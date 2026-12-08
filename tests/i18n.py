import json
from pathlib import Path
import re
import sys
import unicodedata

root = Path("src")
trans_dir = root / "i18n" / "translations"

latin_folds = str.maketrans({
  "đ": "d",
  "Đ": "D",
  "ð": "d",
  "Ð": "D",
  "ł": "l",
  "Ł": "L",
  "ø": "o",
  "Ø": "O",
  "æ": "ae",
  "Æ": "AE",
  "œ": "oe",
  "Œ": "OE",
  "ß": "ss",
  "ẞ": "SS",
  "þ": "th",
  "Þ": "TH",
  "ı": "i",
})


def flatten(obj, prefix="", errors=None, source=""):
  out = {}
  for k, v in obj.items():
    key = f"{prefix}.{k}" if prefix else k
    if isinstance(v, dict):
      if not v and errors is not None:
        errors.append(f"{source}: empty object at {key}")
      out.update(flatten(v, key, errors, source))
    elif isinstance(v, str):
      out[key] = v
    elif errors is not None:
      errors.append(f"{source}: non-string value at {key} ({type(v).__name__})")
  return out


def slugify_taxonomy(raw):
  folded = unicodedata.normalize("NFKD", raw.translate(latin_folds))
  cleaned = "".join(c for c in folded if unicodedata.category(c) not in {"Mn", "Cf"}).lower()
  return re.sub(r"[^a-z0-9]+", "-", cleaned).strip("-") or raw


def collect_keys(en_keys):
  required = set()
  optional = set()
  literals = set()
  client_sections = set()

  for path in root.rglob("*"):
    if not path.is_file() or path.suffix not in {".astro", ".ts", ".js"} or "translations" in path.parts:
      continue
    txt = path.read_text()

    for m in re.finditer(r"""["'`]([a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+)["'`]""", txt):
      literals.add(m.group(1))

    for m in re.finditer(r"""(?:<T\b[^>]*\bkey=|\bt\(\s*(?:lang\s*,\s*)?)["']([a-zA-Z0-9_.-]+)["']""", txt):
      required.add(m.group(1))

    tl_match = re.search(r"const tl = \([^)]+\) => t\(lang, `([a-zA-Z0-9_.]+)\.\$\{", txt)
    if tl_match:
      pref = tl_match.group(1)
      for m in re.finditer(r"""\btl\(\s*["']([a-zA-Z0-9_.-]+)["']\s*\)""", txt):
        required.add(f"{pref}.{m.group(1)}")

    for m in re.finditer(r"clientSections=\{\[([^\]]+)\]\}", txt):
      for sec in re.findall(r"""["']([^"']+)["']""", m.group(1)):
        client_sections.add(sec)

  about_yaml = (root / "content/data/about.yaml").read_text()
  for lang_key in re.findall(r"^\s*-?\s*langKey:\s*([A-Za-z0-9_-]+)", about_yaml, re.M):
    required.add(f"language.{lang_key}")
  dabbling_block = re.search(r"^dabblingLanguages:\s*\n((?:\s*-\s*\S+\n?)+)", about_yaml, re.M)
  if dabbling_block:
    for lang_key in re.findall(r"-\s*([A-Za-z0-9_-]+)", dabbling_block.group(1)):
      required.add(f"language.{lang_key}")
  elsewhere_block = re.search(r"^elsewhere:\s*\n((?:\s*-\s*\S+\n?)+)", about_yaml, re.M)
  if elsewhere_block:
    for page_key in re.findall(r"-\s*([A-Za-z0-9_-]+)", elsewhere_block.group(1)):
      required.add(f"nav.{page_key}")
      required.add(f"{page_key}.description")
  for level in re.findall(r"^\s*-?\s*level:\s*([A-Za-z0-9_-]+)", about_yaml, re.M):
    required.add(f"about.interests.levels.{level}")
  for key in re.findall(r"^\s*-?\s*i18nKey:\s*([A-Za-z0-9_.-]+)", about_yaml, re.M):
    required.add(key)

  about_astro = (root / "pages/about/index.astro").read_text()
  for n in re.findall(r"\d+", re.search(r"whoamiLines\s*=\s*\[([^\]]+)\]", about_astro).group(1)):
    required.add(f"about.terminal.whoami.line{n}")
  for title_key, prefix, count in re.findall(r'titleKey:\s*"([^"]+)",\s*prefix:\s*"(\w+)",\s*count:\s*(\d+)', about_astro):
    required.add(title_key)
    for n in range(1, int(count) + 1):
      required.add(f"about.vibes.{prefix}{n}")

  badges_astro = (root / "pages/badges/index.astro").read_text()
  for cat in re.findall(r"""["']([^"']+)["']""", re.search(r"const categories\s*=\s*\[([^\]]+)\]", badges_astro).group(1)):
    required.add(f"badges.categories.{cat}")

  for post in (root / "content/blog").rglob("*.md"):
    txt = post.read_text()
    if not txt.startswith("---"):
      continue
    fm = txt.split("---", 2)[1]
    if re.search(r"^draft:\s*true\s*$", fm, re.M):
      continue
    for field, kind in (("categories", "category"), ("category", "category"), ("tags", "tag")):
      m = re.search(rf"^{field}:\s*(.+)$", fm, re.M)
      if not m:
        continue
      val = m.group(1).strip()
      items = re.findall(r"""["']([^"']+)["']""", val) if val.startswith("[") else [val.strip("\"'")]
      for item in items:
        optional.add(f"blog.{kind}Labels.{slugify_taxonomy(item)}")

  for kind in ("Like", "Repost", "Reply", "Mention"):
    required.add(f"blog.webmention{kind}")

  def yaml_section(text, name):
    m = re.search(rf"^{name}:\s*\n(.*?)(?=^\S|\Z)", text, re.M | re.S)
    return m.group(1) if m else ""

  brand_yaml = (root / "content/data/brand.yaml").read_text()
  required.update([
    "brand.name.nameLabel",
    "brand.name.displayNameLabel",
    "brand.colors.darkMode",
    "brand.colors.lightMode",
    "brand.logo.formats.png",
    "brand.logo.formats.svg",
  ])
  for key in re.findall(r"^\s*-\s*key:\s*(\S+)", yaml_section(brand_yaml, "colors"), re.M):
    required.add(f"brand.colors.names.{key}")
    required.add(f"brand.colors.descriptions.{key}")
  logos_sec = yaml_section(brand_yaml, "logos")
  for key in re.findall(r"^\s*-\s*key:\s*(\S+)", logos_sec, re.M):
    required.add(f"brand.logo.{key}")
  for dim in re.findall(r"^\s*dimKey:\s*(\S+)", logos_sec, re.M):
    required.add(f"brand.logo.{dim}")
  for key in re.findall(r"^\s*-\s*key:\s*(\S+)", yaml_section(brand_yaml, "fontSamples"), re.M):
    required.add(f"brand.fonts.languages.{key}")
  fonts_sec = yaml_section(brand_yaml, "fonts")
  for key in re.findall(r"^  -\s*key:\s*(\S+)", fonts_sec, re.M):
    required.add(f"brand.fonts.names.{key}")
    required.add(f"brand.fonts.usage.{key}")
  for key in re.findall(r"^      -\s*key:\s*(\S+)", fonts_sec, re.M):
    required.add(f"brand.fonts.languages.{key}")
  for pt in re.findall(r"^\s*-\s*(\S+)", yaml_section(brand_yaml, "usagePoints"), re.M):
    required.add(f"brand.usage.{pt}Title")
    required.add(f"brand.usage.{pt}Text")

  emv_ts = (root / "lib/utils/emvqr.ts").read_text()
  for code in re.findall(r'fail\("(\w+)"', emv_ts):
    required.add(f"emvqr.errors.{code}")

  g2048 = (root / "pages/2048/index.astro").read_text()
  for n in re.findall(r"\d+", re.search(r"\[([0-9,\s]+)\]\.map\(\(num\) => <T key=\{`2048\.instructions", g2048).group(1)):
    required.add(f"2048.instructions{n}")
  for key in re.findall(r'key:\s*"(\w+)"', re.search(r"const controls\s*=\s*\[(.*?)\];", g2048, re.S).group(1)):
    required.add(f"2048.{key}")

  tetris = (root / "pages/tetris/index.astro").read_text()
  for key in re.findall(r'key:\s*"(\w+)"', re.search(r"const controls\s*=\s*\[(.*?)\];", tetris, re.S).group(1)):
    required.add(f"tetris.{key}")

  mrz = (root / "pages/tools/mrz/index.astro").read_text()
  for doc in re.findall(r"""["'](\w+)["']""", re.search(r"const docTypes\s*=\s*\[([^\]]+)\]", mrz).group(1)):
    required.add(f"mrz.{doc}")
  for field_id in re.findall(r'id:\s*"(\w+)"', re.search(r"const dynamicFields\s*=\s*\[(.*?)\];", mrz, re.S).group(1)):
    required.add(f"mrz.{field_id}")

  tc = (root / "pages/tools/text-counter/index.astro").read_text()
  for arr, pref in (("textLangs", "textCounter.languages"), ("stats", "textCounter.stats"), ("speedPresets", "textCounter.speed")):
    for item in re.findall(r"""["'](\w+)["']""", re.search(rf"const {arr}\s*=\s*\[([^\]]+)\]", tc).group(1)):
      required.add(f"{pref}.{item}")
  for title, desc in re.findall(r'title:\s*"(\w+)",\s*desc:\s*"(\w+)"', tc):
    required.add(f"textCounter.advanced.{title}")
    required.add(f"textCounter.advanced.{desc}")

  for page in (root / "pages/tools").glob("*/index.astro"):
    slug = page.parent.name
    required.add(f"tools.items.{slug}.title")
    required.add(f"tools.items.{slug}.description")

  now_yaml = (root / "content/data/now.yaml").read_text()
  for cat in re.findall(r"^\s*(?:-\s*)?category:\s*(\S+)", now_yaml, re.M):
    required.add(f"now.categories.{cat}")

  uses_yaml = (root / "content/data/uses.yaml").read_text()
  for title in re.findall(r"^  -\s*title:\s*(\S+)", yaml_section(uses_yaml, "categories"), re.M):
    required.add(f"uses.categories.{title}")

  consts = (root / "lib/constants/index.ts").read_text()
  for key in re.findall(r'key:\s*"(\w+)"', re.search(r"export const navItems\s*=\s*\[([^\]]+)\]", consts, re.S).group(1)):
    required.add(f"nav.{key}")

  actions = (root / "lib/commands/actions.ts").read_text()
  for key in re.findall(r'^\s*(\w+):\s*"[^"]+",', re.search(r"const navIcons[^=]*=\s*\{([^}]+)\}", actions, re.S).group(1), re.M):
    required.add(f"nav.{key}")
  for direction in ("prev", "next"):
    required.add(f"actionSearch.blog.{direction}")
  for sec in re.findall(r"\[routes\.(\w+)\]:", re.search(r"const sections[^=]*=\s*\{([^}]+)\}", actions, re.S).group(1)):
    required.add(f"actionSearch.{sec}.category")

  used = required | optional | (literals & en_keys)
  return required, used, client_sections


def main():
  errors = []
  en_raw = json.loads((trans_dir / "en.json").read_text())
  en = flatten(en_raw, errors=errors, source="en.json")
  en_keys = set(en)

  required, used, client_sections = collect_keys(en_keys)

  for sec in sorted(client_sections):
    if sec not in en_raw:
      errors.append(f"en.json: missing clientSection '{sec}'")

  for key in sorted(required - en_keys):
    errors.append(f"en.json: missing referenced key '{key}'")

  for key in sorted(en_keys - used):
    errors.append(f"en.json: unused key '{key}'")

  ph_re = re.compile(r"\{\{(\w+)\}\}")
  locale_files = sorted(trans_dir.glob("*.json"))
  for path in locale_files:
    if path.name == "en.json":
      continue
    loc = flatten(json.loads(path.read_text()), errors=errors, source=path.name)
    for key in sorted(set(loc) - en_keys):
      errors.append(f"{path.name}: orphaned key not in en.json '{key}'")
    for key, val in sorted(loc.items()):
      if key in en:
        expected = set(ph_re.findall(en[key]))
        actual = set(ph_re.findall(val))
        if expected != actual:
          errors.append(f"{path.name}: placeholder mismatch at '{key}' (expected {sorted(expected)}, got {sorted(actual)})")

  if errors:
    sys.exit("\n".join(errors))
  print(f"Checked {len(en_keys)} i18n keys across {len(locale_files)} locale files.")


if __name__ == "__main__":
  main()
