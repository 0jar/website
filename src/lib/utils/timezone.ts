import { authorTimezone } from "../constants";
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

function getTimezoneOption(): { timeZone?: string } {
  return readStorage("timezone-anchor") === "author" ? { timeZone: authorTimezone } : {};
}

export function formatDate(date: Date | string, lang = "en", fmt: Intl.DateTimeFormatOptions = dateLong): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString(lang, { ...fmt, ...getTimezoneOption() });
}

export function updateDateElements(root: ParentNode, lang: string, fmt: Intl.DateTimeFormatOptions = dateLong): void {
  root.querySelectorAll<HTMLElement>("[data-date]").forEach((el) => {
    const d = el.getAttribute("data-date");
    if (d) el.textContent = formatDate(d, lang, fmt);
  });
}

export function bindTimezoneUpdates(root: ParentNode, lang: string, fmt: Intl.DateTimeFormatOptions = dateLong): void {
  const update = () => updateDateElements(root, lang, fmt);
  update();
  document.addEventListener("timezone-change", update);
}
