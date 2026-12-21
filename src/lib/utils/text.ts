const graphemeCache = new Map<string, Intl.Segmenter>();
const lineBreakRe = /\r\n?|\u0085|\u2028|\u2029/g;
const controlGarbageRe = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFEFF\uFDD0-\uFDEF\uFFFE\uFFFF]/g;
const loneSurrogateRe = /(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g;

export const hasVisibleRe = /[^\p{White_Space}\p{Cc}\p{Cf}\p{Cs}]/u;
const combiningMarksRe = /\p{Mn}+/gu;
const formatCharsRe = /\p{Cf}+/gu;

const latinFold: Record<string, string> = {
  đ: "d",
  Đ: "D",
  ð: "d",
  Ð: "D",
  ł: "l",
  Ł: "L",
  ø: "o",
  Ø: "O",
  æ: "ae",
  Æ: "AE",
  œ: "oe",
  Œ: "OE",
  ß: "ss",
  ẞ: "SS",
  þ: "th",
  Þ: "TH",
  ı: "i",
};
const latinFoldRe = /[đĐðÐłŁøØæÆœŒßẞþÞı]/g;

export function sanitiseText(raw: string): string {
  return raw.replace(lineBreakRe, "\n").replace(controlGarbageRe, "").replace(loneSurrogateRe, "");
}

export function hasVisibleText(raw: string): boolean {
  return hasVisibleRe.test(sanitiseText(raw));
}

export function* eachGrapheme(text: string, locale = "en"): IterableIterator<string> {
  if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") {
    yield* text;
    return;
  }
  let seg = graphemeCache.get(locale);
  if (!seg) {
    if (graphemeCache.size >= 16) graphemeCache.delete(graphemeCache.keys().next().value!);
    seg = new Intl.Segmenter(locale, { granularity: "grapheme" });
    graphemeCache.set(locale, seg);
  }
  for (const { segment } of seg.segment(text)) yield segment;
}

export function foldLatin(raw: string): string {
  return sanitiseText(raw)
    .replace(latinFoldRe, (c) => latinFold[c] ?? c)
    .normalize("NFKD")
    .replace(combiningMarksRe, "");
}

export function normalizeSearch(raw: string): string {
  return foldLatin(raw).replace(formatCharsRe, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function toPrintableAscii(raw: string): string {
  return foldLatin(raw)
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
