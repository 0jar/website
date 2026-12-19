import { authorTimezone } from "@/lib/constants";
import { readStorage } from "./storage";

export const dateLong: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "long",
  day: "numeric",
};

export const dateFull: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZoneName: "short",
};

export const dateTimestamp: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(lang: string, fmt: Intl.DateTimeFormatOptions, timeZone?: string): Intl.DateTimeFormat {
  const key = `${lang}|${timeZone ?? ""}|${JSON.stringify(fmt)}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    if (formatterCache.size >= 32) formatterCache.delete(formatterCache.keys().next().value!);
    formatter = new Intl.DateTimeFormat(lang, timeZone ? { ...fmt, timeZone } : fmt);
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function activeTimeZone(): string | undefined {
  return readStorage("timezone-anchor") === "author" ? authorTimezone : undefined;
}

export function formatDate(date: Date | string, lang = "en", fmt: Intl.DateTimeFormatOptions = dateLong): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return getFormatter(lang, fmt, activeTimeZone()).format(d);
}

export function updateDateElements(root: ParentNode, lang: string, fmt: Intl.DateTimeFormatOptions = dateLong): void {
  const formatter = getFormatter(lang, fmt, activeTimeZone());
  root.querySelectorAll<HTMLElement>("[data-date]").forEach((el) => {
    const raw = el.getAttribute("data-date");
    if (!raw) return;
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) el.textContent = formatter.format(d);
  });
}

export function bindTimezoneUpdates(root: ParentNode, lang: string, fmt: Intl.DateTimeFormatOptions = dateLong, signal?: AbortSignal): () => void {
  const update = () => updateDateElements(root, lang, fmt);
  update();
  document.addEventListener("timezone-change", update, { signal });
  return () => document.removeEventListener("timezone-change", update);
}
