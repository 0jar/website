#!/usr/bin/env python3

from concurrent.futures import ProcessPoolExecutor
import os
from pathlib import Path
import shutil
import tempfile
from fontTools.subset import Subsetter, Options
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
FONTS_DIR = ROOT / "public" / "fonts"
SUBSETS_DIR = FONTS_DIR / "subsets"
CSS_OUT = FONTS_DIR / "cjk-fonts.css"


def collect_site_codepoints() -> set[int]:
  cps: set[int] = set(range(0x0020, 0x007F))
  for path in (ROOT / "src").rglob("*"):
    if path.is_file() and path.suffix in {".astro", ".ts", ".js", ".json", ".yaml", ".yml", ".md", ".css"}:
      try:
        text = path.read_text(encoding="utf-8")
      except UnicodeDecodeError:
        continue
      for ch in text:
        cps.add(ord(ch))
  return cps


def format_unicode_range(cps: list[int]) -> str:
  if not cps:
    return ""
  s = sorted(set(cps))
  ranges: list[str] = []
  start = prev = s[0]
  for cp in s[1:]:
    if cp == prev + 1:
      prev = cp
    else:
      ranges.append(f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}")
      start = prev = cp
  ranges.append(f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}")
  return ", ".join(ranges)


def subset_recursive() -> None:
  src = FONTS_DIR / "Recursive-VariableFont_CASL,CRSV,MONO,slnt,wght.woff2"
  dst = FONTS_DIR / "Recursive-wght.woff2"
  if not src.exists() or dst.exists():
    return
  font = TTFont(str(src))
  instantiateVariableFont(font, {"CASL": 0, "CRSV": 0.5, "MONO": 0, "slnt": 0, "wght": (400, 700)}, inplace=True)
  font.flavor = "woff2"
  font.save(str(dst))
  font.close()
  print(f"Recursive: {src.stat().st_size // 1024} KB -> {dst.stat().st_size // 1024} KB", flush=True)


def build_chunk(args: tuple[str, str, int, list[int], str, str, str]) -> tuple[int, int, str]:
  ttf_path, out_dir_str, idx, cps, slug, family, weight = args
  opts = Options()
  opts.flavor = "woff2"
  opts.layout_features = ["kern", "liga", "ccmp", "locl", "mark", "mkmk"]
  opts.layout_closure = False
  opts.name_IDs = []
  opts.hinting = False
  opts.desubroutinize = False
  opts.recalc_bounds = False
  opts.recalc_timestamp = False
  opts.recalc_max_values = False
  font = TTFont(ttf_path, lazy=True)
  subsetter = Subsetter(options=opts)
  subsetter.populate(unicodes=cps)
  subsetter.subset(font)
  out_file = Path(out_dir_str) / f"{idx:02d}.woff2"
  font.save(str(out_file))
  font.close()
  urange = format_unicode_range(cps) if idx == 0 else (f"U+{min(cps):04X}" if min(cps) == max(cps) else f"U+{min(cps):04X}-{max(cps):04X}")
  rule = (
    f'@font-face {{\n'
    f'  font-family: "{family}";\n'
    f'  src: url("/fonts/subsets/{slug}/{idx:02d}.woff2") format("woff2");\n'
    f'  font-weight: {weight};\n'
    f'  font-style: normal;\n'
    f'  font-display: swap;\n'
    f'  unicode-range: {urange};\n'
    f'}}'
  )
  return idx, out_file.stat().st_size, rule


def split_font(
  src_name: str,
  slug: str,
  family: str,
  weight: str,
  site_cps: set[int],
  target_chunks: int,
  pool: ProcessPoolExecutor,
  tmp_dir: Path,
) -> list[str]:
  src = FONTS_DIR / src_name
  if not src.exists():
    raise FileNotFoundError(f"Missing source font: {src}")
  out_dir = SUBSETS_DIR / slug
  if out_dir.exists():
    shutil.rmtree(out_dir)
  out_dir.mkdir(parents=True, exist_ok=True)

  tmp_ttf = tmp_dir / f"{slug}.ttf"
  base_font = TTFont(str(src))
  all_cps = sorted(base_font.getBestCmap().keys())
  base_font.flavor = None
  base_font.save(str(tmp_ttf))
  base_font.close()

  priority = sorted(cp for cp in all_cps if cp in site_cps)
  rest = [cp for cp in all_cps if cp not in site_cps]

  chunks: list[list[int]] = []
  if priority:
    chunks.append(priority)
  if rest:
    step = max(1, (len(rest) + target_chunks - 1) // target_chunks)
    for i in range(0, len(rest), step):
      chunks.append(rest[i : i + step])

  jobs = [(str(tmp_ttf), str(out_dir), idx, cps, slug, family, weight) for idx, cps in enumerate(chunks)]
  results = sorted(pool.map(build_chunk, jobs), key=lambda r: r[0])
  tmp_ttf.unlink(missing_ok=True)
  total_bytes = sum(r[1] for r in results)
  first_kb = results[0][1] / 1024 if results else 0.0
  print(f"{family}: {len(chunks)} chunks, priority chunk 00 = {first_kb:.1f} KB, total = {total_bytes / 1024 / 1024:.2f} MB", flush=True)
  return [r[2] for r in results if r[0] != 0] + [r[2] for r in results if r[0] == 0]


def main() -> None:
  site_cps = collect_site_codepoints()
  subset_recursive()
  workers = max(1, min(os.cpu_count() or 4, 8))
  rules: list[str] = ["/* Auto-generated unicode-range font chunks via scripts/subset-fonts.py */"]
  with tempfile.TemporaryDirectory(prefix="font-subset-") as tmp_str:
    tmp_dir = Path(tmp_str)
    with ProcessPoolExecutor(max_workers=workers) as pool:
      rules.extend(split_font("NotoSansSC-VariableFont_wght.woff2", "noto-sc", "Noto Sans SC", "400 700", site_cps, 24, pool, tmp_dir))
      rules.extend(split_font("NotoSansTC-VariableFont_wght.woff2", "noto-tc", "Noto Sans TC", "400 700", site_cps, 24, pool, tmp_dir))
      rules.extend(split_font("Han-Nom-Gothic.woff2", "han-nom", "Han Nom Gothic", "400", site_cps, 24, pool, tmp_dir))
  CSS_OUT.write_text("\n\n".join(rules) + "\n", encoding="utf-8")


if __name__ == "__main__":
  main()
