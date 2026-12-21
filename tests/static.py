"""Check a finished static build, including the English-only Neocities build."""
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import parse_qs, unquote, urljoin, urlsplit
from xml.etree import ElementTree

root = Path(sys.argv[1] if len(sys.argv) > 1 else "dist")
resolved_root = root.resolve()
errors: set[str] = set()


class Links(HTMLParser):
  def __init__(self, page: Path):
    super().__init__()
    self.page = page
    self.rel_page = page.relative_to(root).as_posix()
    self.is_retro = self.rel_page.startswith("retro/")
    self.has_csp = False
    self.allows_style_attr = False
    self.has_inline_style_attr = False
    self.json_script = False
    self.json_chunks: list[str] = []

  def handle_starttag(self, tag, attrs):
    attr_map = dict(attrs)
    if tag == "meta" and (attr_map.get("http-equiv") or "").lower() == "content-security-policy":
      self.has_csp = True
      content = attr_map.get("content") or ""
      if "style-src-attr 'unsafe-inline'" in content:
        self.allows_style_attr = True
    if "style" in attr_map:
      self.has_inline_style_attr = True
    if tag == "fragment":
      errors.add(f"{self.rel_page} contains a literal <Fragment> element")
    if tag == "script":
      if self.is_retro:
        errors.add(f"{self.rel_page} contains a <script> tag in zero-JS retro output")
      if attr_map.get("type") in {"application/json", "application/ld+json"}:
        self.json_script = True
        self.json_chunks = []
    for key in ("href", "src", "action"):
      value = attr_map.get(key)
      if not value:
        continue
      base = "https://build.invalid/" + self.rel_page
      url = urlsplit(urljoin(base, value))
      if url.hostname == "build.invalid" and url.path == "/.netlify/images":
        sources = parse_qs(url.query).get("url")
        if not sources:
          errors.add(f"{self.rel_page} has a CDN image without a source")
          continue
        url = urlsplit(urljoin("https://build.invalid/", sources[0]))
      if url.hostname == "build.invalid":
        check_path(unquote(url.path), self.page)

  def handle_data(self, data):
    if self.json_script:
      self.json_chunks.append(data)

  def handle_endtag(self, tag):
    if tag == "script" and self.json_script:
      raw = "".join(self.json_chunks).strip()
      self.json_script = False
      self.json_chunks = []
      if raw:
        try:
          json.loads(raw)
        except json.JSONDecodeError as exc:
          errors.add(f"{self.rel_page} has invalid embedded JSON: {exc}")


def check_path(path: str, source: Path):
  target = (root / path.lstrip("/")).resolve()
  if not target.is_relative_to(resolved_root):
    errors.add(f"{source.relative_to(root)} links outside build root: {path}")
    return
  if target.is_dir():
    target /= "index.html"
  if not target.is_file():
    errors.add(f"{source.relative_to(root)} links to missing {path}")


def check_security_txt():
  sec_path = root / "security.txt"
  if not sec_path.is_file():
    errors.add("Missing security.txt in build output")
    return
  field_re = re.compile(r"^(Contact|Expires|Encryption|Acknowledgments|Preferred-Languages|Canonical|Policy|Hiring|CSAF):\s*\S+")
  expires_val = None
  for lineno, raw_line in enumerate(sec_path.read_text(encoding="utf-8").splitlines(), start=1):
    line = raw_line.strip()
    if not line or line.startswith("#"):
      continue
    if not field_re.match(line):
      errors.add(f"security.txt:{lineno} is neither a comment nor a valid RFC 9116 field")
    if line.startswith("Expires:"):
      expires_val = line.split(":", 1)[1].strip()
  if not expires_val:
    errors.add("security.txt is missing required Expires field")
  else:
    try:
      exp = datetime.fromisoformat(expires_val.replace("Z", "+00:00"))
      if exp <= datetime.now(timezone.utc):
        errors.add(f"security.txt Expires date is in the past: {expires_val}")
    except ValueError:
      errors.add(f"security.txt has invalid Expires timestamp: {expires_val}")


def check_public_configs():
  configs_dir = root / "configs"
  if not configs_dir.is_dir():
    return
  try:
    import yaml  # type: ignore[import-not-found]
  except ImportError:
    yaml = None
  for cfg in configs_dir.glob("*.y*ml"):
    text = cfg.read_text(encoding="utf-8")
    if yaml is not None:
      try:
        yaml.safe_load(text)
      except Exception as exc:
        errors.add(f"{cfg.relative_to(root)} failed YAML validation: {exc}")
    else:
      for lineno, line in enumerate(text.splitlines(), start=1):
        if re.match(r"^\s+-\S", line):
          errors.add(f"{cfg.relative_to(root)}:{lineno} has malformed YAML list item (missing space after '-')")


pages = list(root.rglob("*.html"))
if not (root / "index.html").is_file():
  sys.exit(f"Missing build at {root}")
for page in pages:
  parser = Links(page)
  parser.feed(page.read_text(encoding="utf-8"))
  parser.close()
  if parser.has_csp and parser.has_inline_style_attr and not parser.allows_style_attr:
    errors.add(f"{parser.rel_page} uses inline style= without style-src-attr 'unsafe-inline' in CSP")

for name in ("rss.xml", "atom.xml", "feed.json"):
  feed = root / name
  for path in [feed, *(root / feed.stem).glob("*" + feed.suffix)]:
    if not path.is_file():
      errors.add(f"Missing feed file {path.relative_to(root)}")
      continue
    if path.suffix == ".json":
      try:
        parsed = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(parsed.get("items"), list):
          errors.add(f"{path.relative_to(root)} JSON feed missing 'items' list")
      except (json.JSONDecodeError, AttributeError) as exc:
        errors.add(f"{path.relative_to(root)} invalid JSON feed: {exc}")
    else:
      try:
        tag = ElementTree.parse(path).getroot().tag
        if tag not in {"rss", "{http://www.w3.org/2005/Atom}feed"}:
          errors.add(f"{path.relative_to(root)} unexpected XML root tag {tag}")
      except ElementTree.ParseError as exc:
        errors.add(f"{path.relative_to(root)} invalid XML feed: {exc}")

sitemap = root / "sitemap.xml"
try:
  for loc in ElementTree.parse(sitemap).iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc"):
    if loc.text:
      check_path(unquote(urlsplit(loc.text).path), sitemap)
except ElementTree.ParseError as exc:
  errors.add(f"sitemap.xml invalid XML: {exc}")

check_security_txt()
check_public_configs()

if errors:
  sys.exit("\n".join(sorted(errors)))
print(f"Checked local links, CSP/retro invariants, security.txt, configs, and embedded JSON in {len(pages)} HTML files, all feeds, and the sitemap.")
