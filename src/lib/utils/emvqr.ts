import { sanitiseText, toPrintableAscii } from "./text";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type EmvScheme = "th" | "sg" | "hk" | "br" | "kh" | "my" | "ph" | "vn" | "custom";

type EmvErrorCode =
  | "invalidTag"
  | "fieldTooLong"
  | "amountDecimal"
  | "amountWhole"
  | "amountPositive"
  | "amountDecimals"
  | "amountLength"
  | "invalidMcc"
  | "invalidBin"
  | "invalidAccount"
  | "thTax"
  | "thEwallet"
  | "thMobile"
  | "sgUen"
  | "sgMobile"
  | "sgExpiry"
  | "hkBank"
  | "hkMobile"
  | "hkEmail"
  | "hkFpsId"
  | "brPixKey"
  | "khBakongId"
  | "myAcquirer"
  | "myAccount"
  | "phBic"
  | "phAccount"
  | "customTag"
  | "customGuid"
  | "customAccount"
  | "customCountry"
  | "customCurrency";

export class EmvQrError extends Error {
  code: EmvErrorCode;
  params?: Record<string, string | number>;
  constructor(code: EmvErrorCode, message: string, params?: Record<string, string | number>) {
    super(message);
    this.name = "EmvQrError";
    this.code = code;
    this.params = params;
  }
}

function fail(code: EmvErrorCode, message: string, params?: Record<string, string | number>): never {
  throw new EmvQrError(code, message, params);
}

interface EmvQrInput {
  scheme: EmvScheme;
  dynamic?: boolean;
  amount?: string;
  currency?: string;
  proxyType?: string;
  account: string;
  secondary?: string;
  extra?: string;
  name?: string;
  city?: string;
  reference?: string;
  mcc?: string;
  country?: string;
  tag?: string;
  guid?: string;
  editable?: boolean;
  expiry?: string;
}

interface TlvField {
  tag: string;
  len: number;
  value: string;
}

interface SchemePack {
  init?: "11" | "12" | "";
  maiTag: string;
  mai: string;
  currency: string;
  country: string;
  decimals?: 0 | 2;
  defaultMcc?: string;
  defaultName?: string;
  defaultCity?: string;
  refSubtag?: string;
  refMax?: number;
  refValue?: string;
  tail?: string;
}

function tlv(tag: string, value: string): string {
  if (!/^\d{2}$/.test(tag)) fail("invalidTag", `Invalid EMVCo tag: ${tag}`, { tag });
  const len = encoder.encode(value).length;
  if (len > 99) fail("fieldTooLong", `EMVCo field ${tag} exceeds 99 bytes`, { tag });
  return `${tag}${String(len).padStart(2, "0")}${value}`;
}

function crc16(data: string): string {
  let crc = 0xffff;
  for (const byte of encoder.encode(data)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parseTlv(payload: string): TlvField[] {
  const bytes = encoder.encode(payload);
  const fields: TlvField[] = [];
  for (let i = 0; i + 4 <= bytes.length;) {
    const tag = decoder.decode(bytes.subarray(i, i + 2));
    const lenStr = decoder.decode(bytes.subarray(i + 2, i + 4));
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lenStr)) break;
    const len = Number(lenStr);
    if (i + 4 + len > bytes.length) break;
    fields.push({ tag, len, value: decoder.decode(bytes.subarray(i + 4, i + 4 + len)) });
    i += 4 + len;
  }
  return fields;
}

const cleanAscii = (raw: string | undefined, max: number, fallback = "") => (toPrintableAscii(raw ?? "").slice(0, max) || fallback).slice(0, max);

function formatAmount(raw: string | undefined, decimals: 0 | 2): string {
  const cleaned = (raw ?? "").trim();
  if (!cleaned) return "";
  const match = cleaned.match(/^(?:0+(?=\d))?(\d+)(?:\.(\d+))?$/);
  if (!match) fail("amountDecimal", "Amount must be a positive decimal number");
  const [, whole, frac = ""] = match;
  if (decimals === 0) {
    if (frac && !/^0+$/.test(frac)) fail("amountWhole", "Amount must be a whole number");
    if (whole === "0") fail("amountPositive", "Amount must be greater than zero");
    if (whole.length > 13) fail("amountLength", "Amount exceeds 13 characters");
    return whole;
  }
  if (frac.length > 2) fail("amountDecimals", "Amount supports at most 2 decimal places");
  const formatted = `${whole}.${frac.padEnd(2, "0")}`;
  if (formatted === "0.00") fail("amountPositive", "Amount must be greater than zero");
  if (formatted.length > 13) fail("amountLength", "Amount exceeds 13 characters");
  return formatted;
}

function packEmv(input: EmvQrInput, cfg: SchemePack): string {
  const init = cfg.init ?? (input.dynamic ? "12" : "11");
  const rawMcc = (input.mcc ?? "").trim();
  if (rawMcc && !/^\d{4}$/.test(rawMcc)) fail("invalidMcc", "MCC must be 4 digits");
  const mcc = cfg.defaultMcc ? rawMcc || cfg.defaultMcc : "";
  const amt = formatAmount(input.amount, cfg.decimals ?? 2);
  const ref = cfg.refValue ?? (cfg.refSubtag ? cleanAscii(input.reference, cfg.refMax ?? 25) : "");

  let body = tlv("00", "01") + (init ? tlv("01", init) : "") + tlv(cfg.maiTag, cfg.mai);
  if (mcc) body += tlv("52", mcc);
  body += tlv("53", cfg.currency);
  if (amt) body += tlv("54", amt);
  body += tlv("58", cfg.country);
  if (cfg.defaultName) body += tlv("59", cleanAscii(input.name, 25, cfg.defaultName));
  if (cfg.defaultCity) body += tlv("60", cleanAscii(input.city, 15, cfg.defaultCity));
  if (cfg.refSubtag && ref) body += tlv("62", tlv(cfg.refSubtag, ref));
  const payload = `${body}${cfg.tail ?? ""}6304`;
  return payload + crc16(payload);
}

function isValidYyyymmdd(s: string): boolean {
  if (!/^\d{8}$/.test(s)) return false;
  const [y, m, d] = [Number(s.slice(0, 4)), Number(s.slice(4, 6)), Number(s.slice(6, 8))];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function buildVietQr(bin: string, account: string, dynamic: boolean, amount = "", note = ""): string {
  if (!/^\d{6}$/.test(bin)) fail("invalidBin", "Invalid 6-digit bank BIN");
  const cleanAccount = toPrintableAscii(account).replace(/[\s-]+/g, "");
  if (!cleanAccount || cleanAccount.length > 38) fail("invalidAccount", "Invalid account number");
  const mai = tlv("00", "A000000727") + tlv("01", tlv("00", bin) + tlv("01", cleanAccount)) + tlv("02", "QRIBFTTA");
  return packEmv(
    { scheme: "vn", dynamic, account, amount, reference: note },
    { maiTag: "38", mai, currency: "704", country: "VN", decimals: 0, refSubtag: "08", refMax: 95 },
  );
}

function formatPromptPay(raw: string, proxyType: string): [string, string] {
  const digits = raw.replace(/\D/g, "");
  if (proxyType === "tax") {
    if (digits.length !== 13) fail("thTax", "Thai National or Tax ID must be 13 digits");
    return ["02", digits];
  }
  if (proxyType === "ewallet") {
    if (digits.length !== 15) fail("thEwallet", "PromptPay E-Wallet ID must be 15 digits");
    return ["03", digits];
  }
  const mobile =
    digits.startsWith("0") && digits.length === 10 ? `0066${digits.slice(1)}` : digits.startsWith("66") && digits.length === 11 ? `00${digits}` : digits;
  if (!/^0066\d{9}$/.test(mobile)) fail("thMobile", "Thai mobile must be 10 digits (08x...) or 0066...");
  return ["01", mobile];
}

function formatPayNow(raw: string, proxyType: string): [string, string] {
  const stripped = sanitiseText(raw).replace(/[\s-]+/g, "");
  if (proxyType === "uen") {
    const uen = toPrintableAscii(stripped).toUpperCase();
    if (!uen || uen.length > 13) fail("sgUen", "Invalid Singapore UEN");
    return ["2", uen];
  }
  const mobile = /^\d{8}$/.test(stripped) ? `+65${stripped}` : /^65\d{8}$/.test(stripped) ? `+${stripped}` : stripped;
  if (!/^\+\d{8,15}$/.test(mobile)) fail("sgMobile", "Invalid PayNow mobile number");
  return ["0", mobile];
}

function formatFpsMobile(raw: string): string {
  const stripped = sanitiseText(raw).replace(/\s+/g, "");
  const digits = stripped.replace(/\D/g, "");
  if (/^\d{8}$/.test(digits)) return `+852-${digits}`;
  if (/^852\d{8}$/.test(digits)) return `+852-${digits.slice(3)}`;
  if (/^\+\d{1,3}-\d{6,15}$/.test(stripped)) return stripped;
  return fail("hkMobile", "FPS mobile must be 8 digits or +852-XXXXXXXX");
}

export function buildEmvQr(input: EmvQrInput): string {
  switch (input.scheme) {
    case "vn":
      return buildVietQr(input.secondary?.replace(/\D/g, "") ?? "", input.account, Boolean(input.dynamic), input.amount, input.reference);

    case "th": {
      const [subtag, value] = formatPromptPay(input.account, input.proxyType || "mobile");
      return packEmv(input, { maiTag: "29", mai: tlv("00", "A000000677010111") + tlv(subtag, value), currency: "764", country: "TH" });
    }

    case "sg": {
      const [type, value] = formatPayNow(input.account, input.proxyType || "mobile");
      const expiry = (input.expiry ?? "").replace(/\D/g, "");
      if (expiry && !isValidYyyymmdd(expiry)) fail("sgExpiry", "PayNow expiry must be a valid YYYYMMDD date");
      const editable = (input.editable ?? !(input.amount ?? "").trim()) ? "1" : "0";
      const mai = tlv("00", "SG.PAYNOW") + tlv("01", type) + tlv("02", value) + tlv("03", editable) + (expiry ? tlv("04", expiry) : "");
      return packEmv(input, {
        maiTag: "26",
        mai,
        currency: "702",
        country: "SG",
        defaultMcc: "0000",
        defaultName: "NA",
        defaultCity: "Singapore",
        refSubtag: "01",
      });
    }

    case "hk": {
      const bankCode = (input.secondary ?? "").replace(/\D/g, "");
      if (bankCode && bankCode.length !== 3) fail("hkBank", "HK bank code must be 3 digits");
      let proxy: string;
      if (input.proxyType === "mobile") {
        proxy = tlv("03", formatFpsMobile(input.account));
      } else if (input.proxyType === "email") {
        const email = toPrintableAscii(input.account).replace(/\s+/g, "");
        if (!/^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/.test(email)) fail("hkEmail", "Invalid email address");
        proxy = tlv("04", email);
      } else {
        const fpsId = input.account.replace(/\D/g, "");
        if (fpsId.length < 7 || fpsId.length > 9) fail("hkFpsId", "FPS ID must be 7 to 9 digits");
        proxy = tlv("02", fpsId);
      }
      const mai = tlv("00", "hk.com.hkicl") + (bankCode ? tlv("01", bankCode) : "") + proxy;
      const currency = input.currency === "156" ? "156" : "344";
      return packEmv(input, { maiTag: "26", mai, currency, country: "HK", defaultMcc: "0000", defaultName: "NA", defaultCity: "HK", refSubtag: "01" });
    }

    case "br": {
      const key = sanitiseText(input.account).replace(/[\s\p{Cf}]+/gu, "");
      if (!key || encoder.encode(key).length > 77) fail("brPixKey", "Invalid Pix key");
      let mai = tlv("00", "br.gov.bcb.pix") + tlv("01", key);
      const descBudget = 99 - encoder.encode(mai).length - 4;
      const desc = descBudget > 0 ? cleanAscii(input.extra, descBudget) : "";
      if (desc) mai += tlv("02", desc);
      const refValue =
        toPrintableAscii(input.reference ?? "")
          .replace(/[^A-Za-z0-9]/g, "")
          .slice(0, 25) || "***";
      return packEmv(input, {
        init: input.dynamic ? "12" : "",
        maiTag: "26",
        mai,
        currency: "986",
        country: "BR",
        defaultMcc: "0000",
        defaultName: "N",
        defaultCity: "BRASILIA",
        refSubtag: "05",
        refValue,
      });
    }

    case "kh": {
      const bakongId = toPrintableAscii(input.account).replace(/\s+/g, "");
      if (!/^[^@\s]+@[^@\s]+$/.test(bakongId) || bakongId.length > 32) fail("khBakongId", "Invalid Bakong ID (e.g. user@bank)");
      const currency = input.currency === "840" ? "840" : "116";
      const tail = input.dynamic ? tlv("99", tlv("00", String(Date.now()))) : "";
      return packEmv(input, {
        maiTag: "29",
        mai: tlv("00", bakongId),
        currency,
        country: "KH",
        decimals: currency === "116" ? 0 : 2,
        defaultMcc: "5999",
        defaultName: "NA",
        defaultCity: "Phnom Penh",
        refSubtag: "01",
        tail,
      });
    }

    case "my": {
      const acquirer = (input.secondary ?? "").replace(/\D/g, "");
      const merchantId = toPrintableAscii(input.account).replace(/\s+/g, "");
      if (!acquirer || acquirer.length > 6) fail("myAcquirer", "DuitNow Acquirer ID must be 1 to 6 digits");
      if (!merchantId || merchantId.length > 28) fail("myAccount", "Invalid DuitNow merchant or account ID");
      const mai = tlv("00", "A0000006150001") + tlv("01", acquirer) + tlv("02", merchantId);
      return packEmv(input, {
        maiTag: "26",
        mai,
        currency: "458",
        country: "MY",
        defaultMcc: "0000",
        defaultName: "NA",
        defaultCity: "Kuala Lumpur",
        refSubtag: "01",
      });
    }

    case "ph": {
      const bic = toPrintableAscii(input.secondary ?? "")
        .replace(/\s+/g, "")
        .toUpperCase();
      const acct = toPrintableAscii(input.account).replace(/[\s-]+/g, "");
      if (!/^[A-Z0-9]{8,11}$/.test(bic)) fail("phBic", "QR Ph BIC must be 8 to 11 alphanumeric characters");
      if (!acct || acct.length > 28) fail("phAccount", "Invalid QR Ph account or wallet number");
      const mai = tlv("00", "com.p2pqrpay") + tlv("01", bic) + tlv("04", acct);
      return packEmv(input, {
        maiTag: "27",
        mai,
        currency: "608",
        country: "PH",
        defaultMcc: "0000",
        defaultName: "NA",
        defaultCity: "Manila",
        refSubtag: "05",
      });
    }

    case "custom": {
      const tagNum = Number(input.tag || "26");
      if (!Number.isInteger(tagNum) || tagNum < 26 || tagNum > 51) fail("customTag", "Template tag must be between 26 and 51");
      const guid = cleanAscii(input.guid, 32);
      const acct = cleanAscii(input.account, 60);
      const sub02 = cleanAscii(input.secondary, 32);
      const country = cleanAscii(input.country, 2).toUpperCase();
      const currency = (input.currency ?? "").replace(/\D/g, "");
      if (!guid) fail("customGuid", "GUID or AID is required");
      if (!acct) fail("customAccount", "Account or merchant ID is required");
      if (!/^[A-Z]{2}$/.test(country)) fail("customCountry", "Country code must be 2 letters (ISO 3166-1 alpha-2)");
      if (!/^\d{3}$/.test(currency)) fail("customCurrency", "Currency code must be 3 digits (ISO 4217 numeric)");
      const mai = tlv("00", guid) + tlv("01", acct) + (sub02 ? tlv("02", sub02) : "");
      return packEmv(input, { maiTag: String(tagNum), mai, currency, country, defaultMcc: "0000", defaultName: "NA", defaultCity: "NA", refSubtag: "05" });
    }
  }
}
