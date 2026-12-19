import { getLocaleFromUrl } from "./routing";
import { getNestedValue, interpolate } from "./utils";
import type { SupportedLanguage } from "@/lib/constants";

export const getPageLocale = (): SupportedLanguage =>
  (document.documentElement.dataset.locale as SupportedLanguage | undefined) || getLocaleFromUrl(new URL(location.href));

let cachedEl: Element | null = null;
let messages: Record<string, unknown> = {};

export function t(key: string, params?: Record<string, string | number>): string {
  const el = document.getElementById("client-messages");
  if (el !== cachedEl) {
    cachedEl = el;
    try {
      const parsed: unknown = JSON.parse(el?.textContent || "{}");
      messages = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
    } catch {
      messages = {};
    }
  }
  const value = getNestedValue(messages, key);
  return value === undefined ? key : interpolate(value, params);
}

export function cycleLanguage(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("#lang-toggle a[hreflang]"));
  if (links.length < 2) return;
  const active = document.documentElement.dataset.locale || document.documentElement.lang;
  const current = links.findIndex((link) => link.hreflang === active);
  links[(current + 1) % links.length].click();
}
