// Site configuration

export const siteUrl = "https://jarema.me";
export const siteName = "Jarema's digital garden";

const localizedSiteNames: Record<string, string> = {
  vi: "Vườn số nhà Jarema",
  ru: "Цифровой сад Яремы",
  et: "Jarema digiaed",
  da: "Jaremas digitalhave",
  zh: "承靖的数字花园",
  pl: "Cyfrowy ogród Jaremy",
  tok: "ma kasi pi jan Jalema",
};

export const getSiteName = (lang?: string) => {
  if (!lang) return siteName;
  for (const code of getLanguageChain(lang)) {
    if (localizedSiteNames[code]) return localizedSiteNames[code];
  }
  return siteName;
};

export const siteDescription =
  "This site is the personal playground and digital garden for Jarema. I write some blog posts, sometimes content about economics, coding, and occasionally I post some cats too.";

export const siteKeywords =
  "Jarema, 0jar, digital garden, personal website, blog, economics, coding, tech, multilingual, student, cat, personal blog, digital playground, independent blog, independent writer, indie web, technology, now page, about page, personal reflections, ideas, thoughts, observation journal, how to build a personal site, economics and coding personal site";

const repoOwner = "0jar";
const repoName = "website";
const repoUrl = `https://codeberg.org/${repoOwner}/${repoName}`;
const iMoodUsername = "jarema";
const statusCafeUsername = "jar";
const hardcoverUsername = "jar";

export const author = {
  name: "Jarema",
  displayName: "∴ Jarema",
  email: "hello@jarema.me",
  note: "Economics major, sometimes coder, most times cat whisperer.",
  image: "/favicons-128.png",
  avatar: "/favicon-128.png",
  photo: "/jaaaremaa.jpg",
  keyUrl: "/keys/pgp",
  keyPath: "/keys/pgp",
  sshKeyPath: "/keys/ssh",
  pgpFingerprint: "81B2 C838 … DD14 3AFF",
  sshFingerprint: "SHA256:8Dhj3S6…bOPWAU",
  repoUrl,
  licenseUrl: `${repoUrl}/src/branch/main/LICENSE`,
  repoOwner,
  repoName,
  country: "Vietnam/Estonia",
  category: "student",
  listenBrainzUsername: "jarema",
  iMoodUsername,
  statusCafeUsername,
  hardcoverUsername,
} as const;

export const contentLicense = {
  name: "CC BY-NC-SA 4.0",
  url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
} as const;

export const migrationPostPath = "/blog/2026/04/welcome-home-astro/";

export const badgeEmbedSnippet = (lang = "en") =>
  `<a href="${siteUrl}/">\n  <img src="${siteUrl}/badges/badge.png"\n       alt="${getSiteName(lang)}" width="88" height="31">\n</a>`;

export const socialLinks = {
  codeberg: `https://codeberg.org/${repoOwner}`,
  github: `https://github.com/${repoOwner}`,
  pronounsPage: "https://pronouns.page/@jerryv",
  fediverse: ["@jar@blob.cat", "@jar@toot.io", "@jarema@mas.to"],
  neocities: "https://neocities.org/site/jarema",
  catsWithJobs: "https://www.reddit.com/r/Catswithjobs/",
} as const;

export const footerLinks = {
  uptime: "https://stats.uptimerobot.com/r43KzDQuuC",
  icpUrl: "https://icp.gov.moe/20266195.html",
  icpLabel: "萌ICP备20266195号",
} as const;

export const alternativeDomains = ["https://jar.tf", "https://z.is-a.dev"] as const;

// External services configuration (keys below are intentionally public btw)
export const services = {
  indieAuth: {
    authEndpoint: "https://indieauth.com/auth",
    tokenEndpoint: "https://tokens.indieauth.com/token",
  },
  webmention: {
    endpoint: "https://webmention.io/jarema.me/webmention",
    microsubEndpoint: "https://aperture.p3k.io/microsub/1060",
    pingbackEndpoint: "https://webmention.io/jarema.me/xmlrpc",
  },
  listenBrainz: {
    apiUrl: "https://api.listenbrainz.org/1",
    profileUrl: "https://listenbrainz.org/user",
    artworkSearchUrl: "https://itunes.apple.com/search",
  },
  iMood: {
    profileUrl: `https://www.imood.com/users/${iMoodUsername}`,
    widgetUrl: `https://moods.imood.com/display/uname-${iMoodUsername}/fg-F2F2F2/bg-1A0F2E/imood.gif`,
  },
  statusCafe: {
    profileUrl: `https://status.cafe/users/${statusCafeUsername}`,
  },
  hardcover: {
    profileUrl: `https://hardcover.app/@${encodeURIComponent(hardcoverUsername)}`,
  },
  mapTiler: {
    embedUrl: "https://api.maptiler.com/tiles/satellite-night/?key=ZtNe0LkdF7pMF24Pxqme#3/58.38/26.72",
  },
  analytics: {
    scriptUrl: "/stats/script.js",
    websiteIds: {
      "jarema.me": "2e9dfa41-fbe7-4799-9adb-0a57b8141a54",
      "z.is-a.dev": "bea729d4-bbf9-494e-a4d9-bcbf2a2ab2f3",
    },
  },
  iframeChat: {
    host: "https://iframe.chat/embed?chat=jaremame",
    scriptUrl: "https://iframe.chat/scripts/main.min.js",
  },
} as const;

export const themeColors = {
  dark: "#1A0F2E",
  light: "#FFFFFF",
} as const;

export const flagColors = {
  pink: "#D60270",
  purple: "#9B4F96",
  blue: "#0038A8",
} as const;

export const supportedLanguages = [
  { code: "en", name: "English", main: true, aliases: ["English"] },
  { code: "vi", name: "Tiếng Việt", main: true, aliases: ["Vietnamese", "Tieng Viet"] },
  { code: "et", name: "Eesti", main: true, aliases: ["Estonian"] },
  { code: "ru", name: "Русский", main: true, aliases: ["Russian", "Russkii", "Russkiy"] },
  { code: "da", name: "Dansk", main: true, aliases: ["Danish"] },
  { code: "zh", name: "中文", main: true, aliases: ["Chinese", "Zhongwen", "Hanyu"] },
  { code: "pl", name: "Polski", other: true, aliases: ["Polish"] },
  { code: "tok", name: "toki pona", other: true, aliases: ["language of the good"] },
  { code: "vi-Hani", name: "㗂越（漢喃）", other: true, aliases: ["Vietnamese", "Han Nom", "Hannom"] },
] as const;

export type SupportedLanguage = (typeof supportedLanguages)[number]["code"];

const languageFallbacks: Partial<Record<string, readonly SupportedLanguage[]>> = {
  "vi-Hani": ["vi"],
};

export const getLanguageChain = (lang: string): string[] => [...new Set([lang, ...(languageFallbacks[lang] ?? []), "en"])];

export const hrefLangLanguages = supportedLanguages.filter((l) => l.code !== "tok" && l.code !== "vi-Hani");

export const completedLanguages: readonly string[] = ["en", "vi", "et", "ru", "da", "zh"];

export const ogLocaleMap: Record<SupportedLanguage, string> = {
  en: "en_US",
  vi: "vi_VN",
  "vi-Hani": "vi_VN",
  zh: "zh_CN",
  ru: "ru_RU",
  da: "da_DK",
  et: "et_EE",
  pl: "pl_PL",
  tok: "en_US",
};

export const themes = ["light", "dark", "system"] as const;
export type Theme = (typeof themes)[number];

export const routes = {
  home: "/",
  about: "/about/",
  blog: "/blog/",
  books: "/books/",
  now: "/now/",
  uses: "/uses/",
  contact: "/contact/",
  guestbook: "/guestbook/",
  chat: "/chat/",
  colophon: "/colophon/",
  scrapbook: "/scrapbook/",
  webring: "/webrings/",
  slashes: "/slashes/",
  brand: "/brand/",
  tools: "/tools/",
  tetris: "/tetris/",
  game2048: "/2048/",
  retro: "/retro/",
  badges: "/badges/",
  blank: "/blank/",
} as const;

export const localePages = Object.values(routes)
  .filter((p) => p !== "/" && p !== "/retro/")
  .map((p) => p.replace(/^\/|\/$/g, ""));

export const keyboardShortcuts: Record<string, string> = {
  home: "h",
  about: "a",
  blog: "b",
  books: "o",
  now: "n",
  uses: "u",
  contact: "c",
  guestbook: "g",
  colophon: "l",
  webring: "w",
  slashes: "/",
  scrapbook: "d",
  brand: "k",
  tools: "x",
  tetris: "t",
  game2048: "z",
  themeToggle: "m",
  languageToggle: "y",
  refreshCat: "r",
  commandPalette: ".",
  keyboardShortcuts: ",",
};

export const navItems = [
  { href: routes.about, key: "about" },
  { href: routes.blog, key: "blog" },
  { href: routes.now, key: "now" },
  { href: routes.uses, key: "uses" },
  { href: routes.contact, key: "contact" },
  { href: routes.guestbook, key: "guestbook" },
  { href: routes.chat, key: "chat" },
  { href: routes.colophon, key: "colophon" },
  { href: routes.slashes, key: "slashes" },
] as const;

export const discordHash = "dh=1d651c707c7a9a0d03b235429393417f9506161c";
export const authorTimezone = "Europe/Tallinn";
export const authorTimezoneLabel = "Tartu, EE";
