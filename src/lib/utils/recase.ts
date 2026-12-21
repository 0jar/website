import { escapeXml } from "./escape";
import { eachGrapheme, foldLatin, sanitiseText } from "./text";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const lineCollator = new Intl.Collator();
const md5K = Int32Array.from({ length: 64 }, (_, j) => Math.trunc(Math.abs(Math.sin(j + 1)) * 4294967296) | 0);
const hashAlgos: Record<string, AlgorithmIdentifier> = {
  "sha-1": "SHA-1",
  "sha-256": "SHA-256",
  "sha-384": "SHA-384",
  "sha-512": "SHA-512",
};

const camelBoundary1 = /([\p{Ll}\p{N}])(\p{Lu})/gu;
const camelBoundary2 = /(\p{Lu})(\p{Lu}\p{Ll})/gu;
const wordRunRe = /[\p{L}\p{M}\p{N}]+/gu;
const fallbackTitleRe = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;

let wordSegmenter: Intl.Segmenter | null | undefined;

function getWordSegmenter(): Intl.Segmenter | null {
  if (wordSegmenter === undefined) {
    wordSegmenter = typeof Intl !== "undefined" && typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
  }
  return wordSegmenter;
}

function capWord(word: string): string {
  const first = eachGrapheme(word).next().value;
  return first ? first.toUpperCase() + word.slice(first.length).toLowerCase() : "";
}

function extractWords(raw: string): string[] {
  return sanitiseText(raw).normalize("NFC").replace(camelBoundary1, "$1 $2").replace(camelBoundary2, "$1 $2").match(wordRunRe) ?? [];
}

function titleCase(raw: string): string {
  const clean = sanitiseText(raw);
  const seg = getWordSegmenter();
  if (!seg) return clean.replace(fallbackTitleRe, capWord);
  let out = "";
  for (const { segment, isWordLike } of seg.segment(clean)) {
    out += isWordLike ? capWord(segment) : segment;
  }
  return out;
}

function md5(str: string): string {
  const hash = [1732584193, -271733879, -1732584194, 271733878];
  const src = encoder.encode(str);
  const bitLength = src.length * 8;
  const paddedLen = ((src.length + 9 + 63) >> 6) << 6;
  const bytes = new Uint8Array(paddedLen);
  bytes.set(src);
  bytes[src.length] = 128;
  for (let i = 0; i < 8; i++) bytes[paddedLen - 8 + i] = Math.floor(bitLength / 2 ** (i * 8)) & 0xff;

  const w = new Int32Array(16);
  const shifts = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < bytes.length; i += 64) {
    for (let j = 0; j < 16; j++) {
      w[j] = bytes[i + j * 4] | (bytes[i + j * 4 + 1] << 8) | (bytes[i + j * 4 + 2] << 16) | (bytes[i + j * 4 + 3] << 24);
    }
    let [a, b, c, d] = hash;
    for (let j = 0; j < 64; j++) {
      const [f, k] =
        j < 16
          ? [(b & c) | (~b & d), j]
          : j < 32
            ? [(d & b) | (~d & c), (5 * j + 1) % 16]
            : j < 48
              ? [b ^ c ^ d, (3 * j + 5) % 16]
              : [c ^ (b | ~d), (7 * j) % 16];
      const rot = shifts[((j >> 4) << 2) + (j & 3)];
      let temp = (a + f + w[k] + md5K[j]) | 0;
      temp = (((temp << rot) | (temp >>> (32 - rot))) + b) | 0;
      a = d;
      d = c;
      c = b;
      b = temp;
    }
    hash[0] = (hash[0] + a) | 0;
    hash[1] = (hash[1] + b) | 0;
    hash[2] = (hash[2] + c) | 0;
    hash[3] = (hash[3] + d) | 0;
  }
  return hash.map((h) => Array.from({ length: 4 }, (_, i) => ((h >>> (i * 8)) & 0xff).toString(16).padStart(2, "0")).join("")).join("");
}

const morsePairs =
  "A:.- B:-... C:-.-. D:-.. E:. F:..-. G:--. H:.... I:.. J:.--- K:-.- L:.-.. M:-- N:-. O:--- P:.--. Q:--.- R:.-. S:... T:- U:..- V:...- W:.-- X:-..- Y:-.-- Z:--.. 0:----- 1:.---- 2:..--- 3:...-- 4:....- 5:..... 6:-.... 7:--... 8:---.. 9:----. .:.-.-.- ,:--..-- ?:..--.. !:-.-.-- -:-....- /:-..-. @:.--.-."
    .split(" ")
    .map((p) => [p[0], p.slice(2)] as const);
const morseMap = new Map(morsePairs);
const morseReverse = new Map(morsePairs.map(([k, v]) => [v, k]));

const caseSep: Record<string, string> = { snake: "_", kebab: "-", dot: ".", path: "/" };

function crc32(str: string): string {
  let crc = 0xffffffff;
  for (const b of encoder.encode(str)) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
}

function encodeBase64(str: string): string {
  const bytes = encoder.encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin);
}

function decodeBase64(raw: string): string {
  const cleaned = raw.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!cleaned) return "";
  if (cleaned.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error("Invalid Base64 string");
  }
  const padded = cleaned.padEnd(Math.ceil(cleaned.length / 4) * 4, "=");
  try {
    const bin = atob(padded);
    return decoder.decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    throw new Error("Invalid Base64 string");
  }
}

function decodeHex(raw: string): string {
  const cleaned = raw.replace(/0x/gi, "").replace(/\s+/g, "");
  if (!cleaned) return "";
  if (cleaned.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(cleaned)) {
    throw new Error("Invalid hex string");
  }
  return decoder.decode(new Uint8Array((cleaned.match(/.{2}/g) || []).map((b) => parseInt(b, 16))));
}

function decodeBin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const chunks = /\s/.test(trimmed) ? trimmed.split(/\s+/) : trimmed.length % 8 === 0 ? (trimmed.match(/.{8}/g) ?? []) : null;
  if (!chunks || chunks.some((b) => !/^[01]{1,8}$/.test(b))) {
    throw new Error("Invalid binary string");
  }
  return decoder.decode(new Uint8Array(chunks.map((b) => parseInt(b, 2))));
}

function decodeUnicode(raw: string): string {
  return raw.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (_, braced, hex) => {
    const cp = parseInt(braced || hex, 16);
    if (cp > 0x10ffff) throw new Error("Invalid Unicode escape");
    return String.fromCodePoint(cp);
  });
}

function decodeHtmlEntities(raw: string): string {
  const ta = document.createElement("textarea");
  ta.innerHTML = raw;
  return ta.value;
}

function encodeMorse(raw: string): string {
  return foldLatin(raw)
    .toUpperCase()
    .trim()
    .split(/\s+/)
    .map((word) =>
      Array.from(word)
        .map((c) => morseMap.get(c) ?? "")
        .filter(Boolean)
        .join(" "),
    )
    .filter(Boolean)
    .join(" / ");
}

function decodeMorse(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed
    .split(/\s*\/\s*/)
    .map((word) =>
      word
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((code) => {
          const ch = morseReverse.get(code);
          if (!ch) throw new Error(`Invalid Morse token: ${code}`);
          return ch;
        })
        .join(""),
    )
    .join(" ");
}

export async function transformText(text: string, mode: string, op: string): Promise<string> {
  if (!text) return "";

  if (mode === "casing") {
    if (op === "reverse")
      return Array.from(eachGrapheme(sanitiseText(text)))
        .reverse()
        .join("");
    if (op === "upper") return text.toUpperCase();
    if (op === "lower") return text.toLowerCase();
    if (op === "title") return titleCase(text);
    if (op === "sentence")
      return sanitiseText(text)
        .toLowerCase()
        .replace(/(^\s*|[.!?]\s+|\n+)(\p{L})/gu, (_, p, c) => p + c.toUpperCase());
    if (op === "invert") return Array.from(eachGrapheme(sanitiseText(text)), (g) => (g === g.toUpperCase() ? g.toLowerCase() : g.toUpperCase())).join("");
    const w = extractWords(text);
    if (op === "camel") return w.length ? w[0].toLowerCase() + w.slice(1).map(capWord).join("") : "";
    if (op === "pascal") return w.map(capWord).join("");
    if (op === "screamingSnake") return w.map((x) => x.toUpperCase()).join("_");
    if (Object.hasOwn(caseSep, op)) return w.map((x) => x.toLowerCase()).join(caseSep[op]);
    return "";
  }

  if (mode === "encode") {
    if (op === "url") return encodeURIComponent(text);
    if (op === "html") return escapeXml(text);
    if (op === "b64") return encodeBase64(text);
    if (op === "b64url") return encodeBase64(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    if (op === "unicode") {
      return Array.from(text, (ch) => {
        const cp = ch.codePointAt(0)!;
        return cp > 0xffff ? `\\u{${cp.toString(16)}}` : `\\u${cp.toString(16).padStart(4, "0")}`;
      }).join("");
    }
    const bytes = encoder.encode(text);
    if (op === "hex") return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    if (op === "bin") return Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" ");
    return "";
  }

  if (mode === "decode") {
    if (op === "b64" || op === "b64url") return decodeBase64(text);
    if (op === "url") return decodeURIComponent(text);
    if (op === "html") return decodeHtmlEntities(text);
    if (op === "hex") return decodeHex(text);
    if (op === "bin") return decodeBin(text);
    if (op === "unicode") return decodeUnicode(text);
    return "";
  }

  if (mode === "hash") {
    if (op === "md5") return md5(text);
    if (op === "crc32") return crc32(text);
    const algo = Object.hasOwn(hashAlgos, op) ? hashAlgos[op] : undefined;
    if (!algo) return "";
    if (!crypto?.subtle) throw new Error("Web Crypto API requires HTTPS or localhost");
    return Array.from(new Uint8Array(await crypto.subtle.digest(algo, encoder.encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  if (mode === "clean") {
    if (op === "stripDiacritics") return foldLatin(text);
    if (op === "slug")
      return foldLatin(text)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    const lines = text.split(/\r?\n/);
    if (op === "trimLines") return lines.map((l) => l.trim()).join("\n");
    if (op === "collapseSpaces") return lines.map((l) => l.replace(/[\t ]+/g, " ").trim()).join("\n");
    if (op === "removeBlankLines") return lines.filter((l) => l.trim().length > 0).join("\n");
    if (op === "dedupeLines") return Array.from(new Set(lines)).join("\n");
    return "";
  }

  if (mode === "lines") {
    const lines = text.split(/\r?\n/);
    if (op === "sortAsc") return lines.sort(lineCollator.compare).join("\n");
    if (op === "sortDesc") return lines.sort((a, b) => lineCollator.compare(b, a)).join("\n");
    if (op === "reverseLines") return lines.reverse().join("\n");
    if (op === "numberLines") return lines.map((l, i) => `${i + 1}. ${l}`).join("\n");
    if (op === "joinSpace")
      return lines
        .map((l) => l.trim())
        .filter(Boolean)
        .join(" ");
    if (op === "joinComma")
      return lines
        .map((l) => l.trim())
        .filter(Boolean)
        .join(", ");
    return "";
  }

  if (mode === "cipher") {
    if (op === "rot13")
      return text.replace(/[A-Za-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - (c <= "Z" ? 65 : 97) + 13) % 26) + (c <= "Z" ? 65 : 97)));
    if (op === "rot47") return text.replace(/[!-~]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 33 + 47) % 94) + 33));
    if (op === "atbash") return text.replace(/[A-Za-z]/g, (c) => String.fromCharCode((c <= "Z" ? 155 : 219) - c.charCodeAt(0)));
    if (op === "morseEncode") return encodeMorse(text);
    if (op === "morseDecode") return decodeMorse(text);
    return "";
  }

  return "";
}
