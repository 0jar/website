import { getPageLocale, cycleLanguage, t } from "@/i18n/client";
import { localePath, stripLocale } from "@/i18n/routing";
import { cycleTheme } from "@/lib/utils/theme";
import { keyboardShortcuts, routes } from "@/lib/constants";
import { icons, type IconName } from "@/lib/constants/icons";

const svgNs = "http://www.w3.org/2000/svg";

export function createIconSvg(name: IconName, className = "w-4 h-4"): SVGSVGElement {
  const spec = icons[name];
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", spec.viewBox ?? "0 0 24 24");
  svg.setAttribute("class", className);
  svg.setAttribute("fill", spec.fill ? "currentColor" : "none");
  if (!spec.fill) {
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", spec.strokeWidth ?? "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
  }

  const path = document.createElementNS(svgNs, "path");
  path.setAttribute("d", spec.d);
  if (spec.dashed) path.setAttribute("stroke-dasharray", "3 3");
  svg.appendChild(path);

  if (spec.filled) {
    const filled = document.createElementNS(svgNs, "path");
    filled.setAttribute("d", spec.filled);
    filled.setAttribute("fill", "currentColor");
    filled.setAttribute("stroke", "none");
    svg.appendChild(filled);
  }
  return svg;
}

export interface Action {
  id: string;
  label: string;
  category: string;
  icon: IconName;
  shortcut?: string;
  run: () => void;
}

type RouteKey = keyof typeof routes;

const navIcons: Partial<Record<RouteKey, IconName>> = {
  home: "home",
  about: "user",
  blog: "book-open",
  books: "book-open",
  now: "clock",
  uses: "wrench",
  contact: "mail",
  guestbook: "message-square",
  colophon: "file-text",
  webring: "flip-horizontal-2",
  scrapbook: "calendar",
  slashes: "slash",
  brand: "tag",
  tools: "wrench",
};

export function getActions(): Action[] {
  const path = stripLocale(location.pathname);
  const navigate = (href: string) => () => location.assign(localePath(getPageLocale(), href));
  const actions: Action[] = (Object.entries(navIcons) as [RouteKey, IconName][]).map(([id, icon]) => ({
    id,
    category: t("keyboardShortcuts.navigation"),
    label: t(`nav.${id}`),
    icon,
    shortcut: keyboardShortcuts[id],
    run: navigate(routes[id]),
  }));

  const add = (id: string, label: string, icon: IconName, category: string, run: () => void, shortcut?: string) =>
    actions.push({ id, label, icon, category, run, shortcut });

  const dark = document.documentElement.classList.contains("dark");
  add(
    "theme",
    t(dark ? "actionSearch.switchLightMode" : "actionSearch.switchDarkMode"),
    dark ? "sun" : "moon",
    t("actionSearch.appearance"),
    cycleTheme,
    keyboardShortcuts.themeToggle,
  );

  if (document.getElementById("lang-toggle")) {
    add("language", t("actionSearch.cycleLanguage"), "languages", t("actionSearch.appearance"), cycleLanguage, keyboardShortcuts.languageToggle);
  }

  const refresh = document.querySelector<HTMLButtonElement>("mood-cat [data-refresh]");
  if (refresh) {
    add("refresh-cat", t("keyboardShortcuts.refreshCat"), "refresh-cw", t("actionSearch.fun"), () => refresh.click(), keyboardShortcuts.refreshCat);
  }

  add("tetris", t("actionSearch.tetris"), "gamepad-2", t("actionSearch.games"), navigate(routes.tetris), keyboardShortcuts.tetris);
  add("2048", t("actionSearch.2048"), "gamepad-2", t("actionSearch.games"), navigate(routes.game2048), keyboardShortcuts.game2048);

  const blog = t("actionSearch.blog.category");
  if (path === routes.blog) {
    add("search", t("actionSearch.blog.search"), "search", blog, () => document.getElementById("blog-search")?.focus());
    add("filter", t("actionSearch.blog.filterTag"), "tag", blog, () => document.getElementById("filter-button")?.click());
    for (const dir of ["next", "prev"] as const) {
      add(dir, t(`actionSearch.blog.${dir}`), dir === "next" ? "arrow-down" : "arrow-up", blog, () => {
        const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".blog-post:not([hidden]) a"));
        if (!links.length) return;
        const current = links.findIndex((link) => link === document.activeElement);
        const next = dir === "next" ? current + 1 : current <= 0 ? links.length - 1 : current - 1;
        links[next % links.length]?.focus();
      });
    }
  } else if (path.startsWith(routes.blog)) {
    for (const dir of ["prev", "next"] as const) {
      const link = document.querySelector<HTMLAnchorElement>(`main a[rel="${dir}"]`);
      if (link) {
        add(dir, t(`actionSearch.blog.${dir}`), dir === "prev" ? "arrow-left" : "arrow-right", blog, () => link.click());
      }
    }
    add("back", t("actionSearch.blog.back"), "arrow-left", blog, navigate(routes.blog), keyboardShortcuts.blog);
  }

  const sections: Record<string, string> = {
    [routes.about]: "main section[id]",
    [routes.now]: "#now-items-container article",
    [routes.uses]: "main section[id]",
    [routes.colophon]: "main section[id]",
  };
  if (sections[path]) {
    const section = path.split("/")[1];
    document.querySelectorAll<HTMLElement>(sections[path]).forEach((el, i) => {
      const label = el.querySelector("h2, h3")?.textContent?.trim();
      if (label) {
        add(`section-${i}`, label, "book-open", t(`actionSearch.${section}.category`), () => {
          el.tabIndex = -1;
          el.focus({ preventScroll: true });
          el.scrollIntoView({ block: "center" });
        });
      }
    });
  }

  return actions;
}
