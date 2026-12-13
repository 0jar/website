// i18n

import en from "./translations/en.json";
import vi from "./translations/vi.json";
import ru from "./translations/ru.json";
import et from "./translations/et.json";
import da from "./translations/da.json";
import zh from "./translations/zh.json";
import pl from "./translations/pl.json";
import tok from "./translations/tok.json";
import viHani from "./translations/vi-Hani.json";

export { supportedLanguages, type SupportedLanguage } from "@/lib/constants";

export const translations: Record<string, Record<string, unknown>> = {
  en,
  vi,
  ru,
  et,
  da,
  zh,
  pl,
  tok,
  "vi-Hani": viHani,
};

import { getNestedValue, interpolate } from "@/i18n/utils";
import { getLanguageChain, type SupportedLanguage } from "@/lib/constants";

function mergeSection(base: unknown, override: unknown): unknown {
  if (override === undefined) return base;
  if (base && typeof base === "object" && !Array.isArray(base) && override && typeof override === "object" && !Array.isArray(override)) {
    const merged: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(override as Record<string, unknown>)) {
      merged[k] = mergeSection(merged[k], v);
    }
    return merged;
  }
  return override;
}

export function t(lang: string, key: string, params?: Record<string, string | number>): string {
  for (const code of getLanguageChain(lang)) {
    const dict = translations[code];
    if (!dict) continue;
    const value = getNestedValue(dict, key);
    if (value) return interpolate(value, params);
  }
  return key;
}

export function getClientMessages(lang: string, sections: readonly string[]): Record<string, unknown> {
  const chain = getLanguageChain(lang).reverse();
  return Object.fromEntries(
    sections.map((section) => [section, chain.reduce<unknown>((acc, code) => mergeSection(acc, translations[code]?.[section]), undefined)]),
  );
}

export function pickLocalized(content: Partial<Record<SupportedLanguage, string>>, lang: SupportedLanguage = "en"): string {
  for (const code of getLanguageChain(lang)) {
    const value = content[code as SupportedLanguage];
    if (value) return value;
  }
  return Object.values(content).find((v) => v !== undefined) || "";
}
