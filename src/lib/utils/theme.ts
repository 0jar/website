import { themeColors, themes, type Theme } from "@/lib/constants";
import { readStorage, writeStorage } from "./storage";

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

function resolveTheme(theme: string | null): "light" | "dark" {
  if (theme === "light") return "light";
  if (theme === "system") return darkQuery().matches ? "dark" : "light";
  return "dark";
}

function syncDocumentTheme(theme: Theme) {
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(resolved);

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) meta.content = theme === "system" ? "light dark" : resolved;
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) themeColor.content = themeColors[resolved];
  root.style.colorScheme = resolved;
}

export function applyTheme(theme: Theme, persist = true): void {
  if (persist) writeStorage("theme", theme);
  syncDocumentTheme(theme);
  document.dispatchEvent(new Event("theme-change"));
}

function getSavedTheme(): Theme {
  const saved = readStorage("theme");
  return themes.includes(saved as Theme) ? (saved as Theme) : "dark";
}

export function cycleTheme(): void {
  const current = getSavedTheme();
  applyTheme(themes[(themes.indexOf(current) + 1) % themes.length]);
}

let listenersBound = false;
export function initThemeSync(): void {
  if (listenersBound) return;
  listenersBound = true;

  const mql = darkQuery();
  mql.addEventListener("change", () => {
    if (getSavedTheme() === "system") {
      syncDocumentTheme("system");
      document.dispatchEvent(new Event("theme-change"));
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key !== null && e.key !== "theme") return;
    syncDocumentTheme(getSavedTheme());
    document.dispatchEvent(new Event("theme-change"));
  });
}
