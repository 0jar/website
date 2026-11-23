import { getLocaleFromUrl } from "./routing";
import { getNestedValue, interpolate } from "./utils";

export const getPageLocale = () => getLocaleFromUrl(new URL(location.href));

let cachedEl: Element | null = null;
let messages: Record<string, unknown> = {};

export function t(key: string, params?: Record<string, string | number>): string {
  const el = document.getElementById("client-messages");
  if (el !== cachedEl) {
    cachedEl = el;
    messages = JSON.parse(el?.textContent || "{}");
  }
  const value = getNestedValue(messages, key);
  return value === undefined ? key : interpolate(value, params);
}

export function cycleLanguage(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("#lang-toggle a[hreflang]"));
  if (!links.length) return;
  const current = links.findIndex((link) => link.hreflang === document.documentElement.lang);
  links[(current + 1) % links.length].click();
}
