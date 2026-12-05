import { escapeXml } from "./escape";
import { eachGrapheme, sanitiseText } from "./text";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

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
  const bytes = Array.from(encoder.encode(str));
  const bitLength = bytes.length * 8;
  bytes.push(128);
  while ((bytes.length * 8) % 512 !== 448) bytes.push(0);
  for (let i = 0; i < 8; i++) bytes.push(Math.floor(bitLength / 2 ** (i * 8)) & 0xff);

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
      let temp = (a + f + w[k] + Math.trunc(Math.abs(Math.sin(j + 1)) * 4294967296)) | 0;
      temp = ((temp << rot) | (temp >>> (32 - rot))) + b;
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

function decodeBase64(raw: string): string {
  const cleaned = raw.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!cleaned) return "";
  if (cleaned.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error("Invalid Base64 string");
  }
  const padded = cleaned.padEnd(Math.ceil(cleaned.length / 4) * 4, "=");
  const bin = atob(padded);
  return decoder.decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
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
    const w = extractWords(text);
    if (op === "camel") return w.length ? w[0].toLowerCase() + w.slice(1).map(capWord).join("") : "";
    if (op === "pascal") return w.map(capWord).join("");
    if (op === "snake") return w.map((x) => x.toLowerCase()).join("_");
    if (op === "screaming_snake") return w.map((x) => x.toUpperCase()).join("_");
    if (op === "kebab") return w.map((x) => x.toLowerCase()).join("-");
    return "";
  }

  if (mode === "encode") {
    if (op === "url") return encodeURIComponent(text);
    if (op === "html") return escapeXml(text);
    const bytes = encoder.encode(text);
    if (op === "b64") {
      let bin = "";
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(bin);
    }
    if (op === "hex") return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    if (op === "bin") return Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" ");
    return "";
  }

  if (mode === "decode") {
    if (op === "b64") return decodeBase64(text);
    if (op === "url") return decodeURIComponent(text);
    if (op === "html") return new DOMParser().parseFromString(text, "text/html").documentElement.textContent || "";
    if (op === "hex") return decodeHex(text);
    if (op === "bin") return decodeBin(text);
    return "";
  }

  if (mode === "hash") {
    return op === "md5"
      ? md5(text)
      : Array.from(new Uint8Array(await crypto.subtle.digest(op.toUpperCase(), encoder.encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  return "";
}
