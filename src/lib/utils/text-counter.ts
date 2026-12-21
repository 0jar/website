import { hasVisibleRe, eachGrapheme, sanitiseText } from "./text";

interface TextAnalysisOptions {
  locale?: string;
  newlineAsParagraph?: boolean;
  countWords?: boolean;
}

interface TextCounts {
  characters: number;
  charactersNoSpaces: number;
  readableChars: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
}

interface Segmenters {
  word: Intl.Segmenter;
  sentence: Intl.Segmenter;
}

const supportedLocales = new Set(["en", "vi", "et", "zh", "ru"]);
const segmenterCache = new Map<string, Segmenters>();

const ignorableClusterRe = /^[\p{Cc}\p{Cf}\p{Cs}]+$/u;
const whitespaceOnlyRe = /^[\p{White_Space}]+$/u;
const hasWordCharRe = /[\p{L}\p{N}]/u;

const urlRe = /\b(?:https?:\/\/|ftp:\/\/|mailto:)[^\s<>"')\]}]+/gi;
const emailRe = /(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const trailingPunctRe = /[.,!?;:…]+$/;
const blankLineRe = /\n[^\S\n]*\n+/;

const fallbackWordRe = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const fallbackSentenceRe = /[.!?…。！？।؟‽‼⁉]+(?=["'”’)\]}»」』】〉》]*[\s\n]|$)|\n+/u;

function resolveLocale(locale: string): string {
  return supportedLocales.has(locale) ? locale : "en";
}

function getSegmenters(locale: string): Segmenters | null {
  if (typeof Intl === "undefined" || typeof Intl.Segmenter !== "function") return null;
  const key = resolveLocale(locale);
  let cached = segmenterCache.get(key);
  if (!cached) {
    cached = {
      word: new Intl.Segmenter(key, { granularity: "word" }),
      sentence: new Intl.Segmenter(key, { granularity: "sentence" }),
    };
    segmenterCache.set(key, cached);
  }
  return cached;
}

function maskUrlsAndEmails(text: string): string {
  return text
    .replace(urlRe, (match) => `url${match.match(trailingPunctRe)?.[0] ?? ""}`)
    .replace(emailRe, (match) => `email${match.match(trailingPunctRe)?.[0] ?? ""}`);
}

export function analyzeText(raw: string, { locale = "en", newlineAsParagraph = false, countWords = true }: TextAnalysisOptions = {}): TextCounts {
  const text = sanitiseText(raw);
  if (!text) {
    return { characters: 0, charactersNoSpaces: 0, readableChars: 0, words: 0, sentences: 0, paragraphs: 0, lines: 0 };
  }

  const resolvedLocale = resolveLocale(locale);
  const seg = getSegmenters(resolvedLocale);

  let characters = 0;
  let charactersNoSpaces = 0;
  let readableChars = 0;

  for (const g of eachGrapheme(text, resolvedLocale)) {
    if (g !== "\t" && ignorableClusterRe.test(g)) continue;
    characters++;
    if (!whitespaceOnlyRe.test(g)) {
      charactersNoSpaces++;
      if (hasWordCharRe.test(g)) readableChars++;
    }
  }

  const masked = maskUrlsAndEmails(text);

  let words = 0;
  if (countWords) {
    if (seg) {
      for (const s of seg.word.segment(masked)) {
        if (s.isWordLike && hasWordCharRe.test(s.segment)) words++;
      }
    } else {
      words = masked.match(fallbackWordRe)?.length ?? 0;
    }
  }

  let sentences = 0;
  if (seg) {
    for (const s of seg.sentence.segment(masked)) {
      if (hasWordCharRe.test(s.segment)) sentences++;
    }
  } else {
    sentences = masked.split(fallbackSentenceRe).filter((s) => hasWordCharRe.test(s)).length;
  }

  const chunks = newlineAsParagraph ? text.split("\n") : text.split(blankLineRe);
  const paragraphs = chunks.filter((chunk) => hasVisibleRe.test(chunk)).length;
  const lines = text.split("\n").length;

  return { characters, charactersNoSpaces, readableChars, words, sentences, paragraphs, lines };
}

export function formatDuration(units: number, wpm: number, fallbackWpm: number): string {
  if (units <= 0) return "0s";
  const rate = Number.isFinite(wpm) && wpm > 0 ? wpm : Number.isFinite(fallbackWpm) && fallbackWpm > 0 ? fallbackWpm : 200;
  const sec = Math.ceil((units / rate) * 60);
  if (sec >= 3600) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  }
  return `${sec}s`;
}
