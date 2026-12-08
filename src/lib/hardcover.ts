import { author, siteUrl } from "@/lib/constants";
import { getSingle } from "@/lib/data";
import { fetchHardcoverBookshelf, type BookshelfData } from "@/lib/hardcover-api";

export { statusOrder, type BookEntry, type BookshelfData, type BookStatus } from "@/lib/hardcover-api";

const emptyShelf = (): BookshelfData => ({
  username: author.hardcoverUsername,
  name: author.name,
  syncedAt: null,
  books: [],
});

async function readSnapshot(): Promise<BookshelfData> {
  try {
    return await getSingle("books");
  } catch {
    return emptyShelf();
  }
}

let cached: Promise<BookshelfData> | null = null;

export function getBookshelf(): Promise<BookshelfData> {
  if (cached) return cached;

  cached = (async () => {
    const token = process.env.HARDCOVER_API_TOKEN || import.meta.env?.HARDCOVER_API_TOKEN || "";
    const skip = process.env.SKIP_HARDCOVER === "1" || (Boolean(import.meta.env?.DEV) && process.env.HARDCOVER_REFRESH !== "1");

    if (!token || skip) return readSnapshot();

    try {
      const host = new URL(siteUrl).hostname;
      const { data } = await fetchHardcoverBookshelf(token, {
        userAgent: `${host}/books (+${siteUrl})`,
        fallbackUsername: author.hardcoverUsername,
        fallbackName: author.name,
      });
      return data;
    } catch (error) {
      console.warn("[hardcover] Falling back to cached snapshot:", error instanceof Error ? error.message : error);
      return readSnapshot();
    }
  })();

  return cached;
}
