import { httpUrl, httpsUrl } from "@/lib/utils/url";

interface WebmentionAuthor {
  type?: string;
  name?: string;
  url?: string;
  photo?: string;
}

export interface Webmention {
  type?: string;
  author?: WebmentionAuthor;
  url?: string;
  published?: string;
  "wm-received"?: string;
  "wm-id"?: number;
  "wm-property"?: string;
  "wm-source"?: string;
  content?: { text?: string };
}

const webmentionsCache = new Map<string, Promise<Webmention[]>>();
const maxConcurrent = 6;
let activeFetches = 0;
const waitQueue: (() => void)[] = [];

function acquireSlot(): Promise<void> {
  if (activeFetches < maxConcurrent) {
    activeFetches++;
    return Promise.resolve();
  }
  return new Promise((resolve) => waitQueue.push(resolve));
}

function releaseSlot() {
  const next = waitQueue.shift();
  if (next) next();
  else activeFetches--;
}

function parseTimestamp(wm: Webmention): number {
  const ts = Date.parse(wm.published || wm["wm-received"] || "");
  return Number.isFinite(ts) ? ts : 0;
}

function sanitizeMention(raw: unknown): Webmention | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const rawAuthor = item.author && typeof item.author === "object" ? (item.author as Record<string, unknown>) : undefined;
  const rawContent = item.content && typeof item.content === "object" ? (item.content as Record<string, unknown>) : undefined;
  return {
    type: typeof item.type === "string" ? item.type : undefined,
    author: rawAuthor
      ? {
          type: typeof rawAuthor.type === "string" ? rawAuthor.type : undefined,
          name: typeof rawAuthor.name === "string" ? rawAuthor.name : undefined,
          url: typeof rawAuthor.url === "string" ? httpUrl(rawAuthor.url) : undefined,
          photo: typeof rawAuthor.photo === "string" ? httpsUrl(rawAuthor.photo) : undefined,
        }
      : undefined,
    url: typeof item.url === "string" ? httpUrl(item.url) : undefined,
    published: typeof item.published === "string" ? item.published : undefined,
    "wm-received": typeof item["wm-received"] === "string" ? item["wm-received"] : undefined,
    "wm-id": typeof item["wm-id"] === "number" ? item["wm-id"] : undefined,
    "wm-property": typeof item["wm-property"] === "string" ? item["wm-property"] : undefined,
    "wm-source": typeof item["wm-source"] === "string" ? httpUrl(item["wm-source"]) : undefined,
    content: rawContent && typeof rawContent.text === "string" ? { text: rawContent.text } : undefined,
  };
}

export async function fetchWebmentions(target: string): Promise<Webmention[]> {
  if (process.env.SKIP_WEBMENTIONS === "1" || process.env.SKIP_WEBMENTIONS === "true") return [];
  if (webmentionsCache.has(target)) return webmentionsCache.get(target)!;
  const promise = (async () => {
    await acquireSlot();
    try {
      const response = await fetch(`https://webmention.io/api/mentions.jf2?target=${encodeURIComponent(target)}&per-page=200`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return [];
      const data = await response.json();
      if (!data || !Array.isArray(data.children)) return [];
      return data.children
        .map(sanitizeMention)
        .filter((wm: Webmention | null): wm is Webmention => wm !== null)
        .sort((a: Webmention, b: Webmention) => parseTimestamp(a) - parseTimestamp(b));
    } catch {
      return [];
    } finally {
      releaseSlot();
    }
  })();
  webmentionsCache.set(target, promise);
  return promise;
}
