import { supportedLanguages, type SupportedLanguage } from "@/lib/constants";

const neocitiesFlag = (typeof process !== "undefined" ? process.env.NEOCITIES : undefined) ?? import.meta.env?.NEOCITIES;
const isNeocities = neocitiesFlag === "1" || neocitiesFlag === "true";

export const locales: readonly SupportedLanguage[] = isNeocities
  ? []
  : supportedLanguages.map((l) => l.code).filter((c): c is Exclude<SupportedLanguage, "en"> => c !== "en");

const localeSet = new Set<string>(locales);

export function localeStaticPaths() {
  return locales.map((locale) => ({ params: { locale } }));
}

export function getLocaleFromUrl(url: URL): SupportedLanguage {
  const [, segment] = url.pathname.split("/");
  return localeSet.has(segment) ? (segment as SupportedLanguage) : "en";
}

export function localePath(locale: string, path: string): string {
  const clean = `/${path.replace(/^\/+/, "")}`;
  return locale === "en" ? clean : `/${locale}${clean}`;
}

export function stripLocale(pathname: string): string {
  for (const loc of locales) {
    if (pathname.startsWith(`/${loc}/`)) return pathname.slice(loc.length + 1);
    if (pathname === `/${loc}`) return "/";
  }
  return pathname;
}
