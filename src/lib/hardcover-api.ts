export type BookStatus = "reading" | "read" | "want" | "paused" | "dnf";

export const statusOrder: readonly BookStatus[] = ["reading", "read", "want", "paused", "dnf"];

const statusById: Record<number, BookStatus> = {
  1: "want",
  2: "reading",
  3: "read",
  4: "paused",
  5: "dnf",
};

const readingFormatById: Record<number, string> = {
  1: "Physical",
  2: "Audiobook",
  3: "Physical & Audio",
  4: "Ebook",
};

export interface BookEntry {
  id: number;
  status: BookStatus;
  rating: number | null;
  review: string | null;
  hasSpoilers: boolean;
  starred: boolean;
  dateAdded: string | null;
  lastReadDate: string | null;
  updatedAt: string | null;
  title: string;
  slug: string | null;
  authors: string[];
  pages: number | null;
  releaseYear: number | null;
  releaseDate: string | null;
  format: string | null;
  progress: number | null;
  progressPages: number | null;
  coverUrl: string | null;
  coverColor: string | null;
}

export interface BookshelfData {
  username: string;
  name: string;
  syncedAt: string | null;
  books: BookEntry[];
}

const hardcoverEndpoint = "https://api.hardcover.app/v1/graphql";

const hardcoverQuery = `query Bookshelf {
  me {
    id
    username
    name
    user_books(
      where: { privacy_setting_id: { _eq: 1 }, status_id: { _in: [1, 2, 3, 4, 5] } }
      order_by: [{ updated_at: desc }]
    ) {
      id status_id rating review_raw review_has_spoilers date_added first_read_date last_read_date updated_at starred
      user_book_reads(order_by: [{ id: desc }], limit: 1) { finished_at progress progress_pages }
      book { title slug pages release_date release_year cached_image cached_contributors }
      edition { pages release_date edition_format reading_format_id cached_image }
    }
  }
}`;

interface RawContributor {
  author?: { name?: string | null } | null;
  contribution?: string | null;
  primary?: boolean | null;
}

interface RawImage {
  url?: string | null;
  color?: string | null;
}

interface RawRead {
  finished_at?: string | null;
  progress?: number | null;
  progress_pages?: number | null;
}

interface RawUserBook {
  id: number;
  status_id: number;
  rating?: number | null;
  review_raw?: string | null;
  review_has_spoilers?: boolean | null;
  date_added?: string | null;
  first_read_date?: string | null;
  last_read_date?: string | null;
  updated_at?: string | null;
  starred?: boolean | null;
  user_book_reads?: RawRead[] | null;
  book?: {
    title?: string | null;
    slug?: string | null;
    pages?: number | null;
    release_date?: string | null;
    release_year?: number | null;
    cached_image?: RawImage | null;
    cached_contributors?: RawContributor[] | null;
  } | null;
  edition?: {
    pages?: number | null;
    release_date?: string | null;
    edition_format?: string | null;
    reading_format_id?: number | null;
    cached_image?: RawImage | null;
  } | null;
}

interface RawResponse {
  data?: {
    me?:
      | { username?: string | null; name?: string | null; user_books?: RawUserBook[] | null }
      | Array<{ username?: string | null; name?: string | null; user_books?: RawUserBook[] | null }>
      | null;
  };
  errors?: Array<{ message?: string }>;
}

const safeHttpsUrl = (raw: string | null | undefined): string | null => {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};

const safeHexColor = (raw: string | null | undefined): string | null =>
  raw && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(raw.trim()) ? raw.trim() : null;

const safeSlug = (raw: string | null | undefined): string | null => (raw && /^[a-z0-9-]+$/i.test(raw.trim()) ? raw.trim() : null);

function extractAuthors(contributors: RawContributor[] | null | undefined): string[] {
  if (!Array.isArray(contributors) || !contributors.length) return [];
  const primary = contributors.filter((c) => c.primary === true || !c.contribution || c.contribution.toLowerCase() === "author");
  const seen = new Set<string>();
  const names: string[] = [];
  for (const item of primary.length ? primary : contributors) {
    const name = item.author?.name?.trim();
    if (name && !seen.has(name)) {
      seen.add(name);
      names.push(name);
    }
  }
  return names;
}

function computeProgress(read: RawRead | undefined, pages: number | null) {
  const progressPages = typeof read?.progress_pages === "number" && read.progress_pages > 0 ? read.progress_pages : null;
  if (typeof read?.progress === "number" && read.progress > 0) {
    const pct = read.progress <= 1 ? Math.round(read.progress * 100) : Math.round(read.progress);
    return { progress: Math.min(100, Math.max(0, pct)), progressPages };
  }
  if (progressPages !== null && pages && pages > 0) {
    return { progress: Math.min(100, Math.round((progressPages / pages) * 100)), progressPages };
  }
  return { progress: null, progressPages };
}

export async function fetchHardcoverBookshelf(
  token: string,
  opts: { userAgent: string; fallbackUsername: string; fallbackName: string },
): Promise<{ data: BookshelfData; rateLimit: string | null }> {
  const clean = token.trim();
  const response = await fetch(hardcoverEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: /^Bearer\s+/i.test(clean) ? clean : `Bearer ${clean}`,
      "User-Agent": opts.userAgent,
    },
    body: JSON.stringify({ query: hardcoverQuery }),
    signal: AbortSignal.timeout(15000),
  });

  const rateLimit = response.headers.get("ratelimit");
  if (!response.ok) throw new Error(`Hardcover API returned HTTP ${response.status}${rateLimit ? ` (${rateLimit})` : ""}`);

  let json: RawResponse;
  try {
    json = (await response.json()) as RawResponse;
  } catch {
    throw new Error("Hardcover API returned invalid JSON");
  }
  if (json.errors?.length) throw new Error(`Hardcover GraphQL error: ${json.errors.map((e) => e.message).join("; ")}`);

  const me = Array.isArray(json.data?.me) ? json.data?.me[0] : json.data?.me;
  const books: BookEntry[] = [];

  for (const ub of me?.user_books ?? []) {
    const status = statusById[ub.status_id];
    const title = ub.book?.title?.trim();
    if (!status || !title) continue;

    const img = ub.edition?.cached_image?.url ? ub.edition.cached_image : ub.book?.cached_image;
    const pages = ub.edition?.pages || ub.book?.pages || null;
    const releaseDate = ub.book?.release_date || ub.edition?.release_date || null;
    const releaseYear = ub.book?.release_year ?? (releaseDate ? Number(releaseDate.slice(0, 4)) || null : null);
    const format = ub.edition?.edition_format?.trim() || (ub.edition?.reading_format_id ? readingFormatById[ub.edition.reading_format_id] || null : null);
    const latestRead = ub.user_book_reads?.[0];
    const { progress, progressPages } = status === "reading" ? computeProgress(latestRead, pages) : { progress: null, progressPages: null };

    books.push({
      id: ub.id,
      status,
      rating: typeof ub.rating === "number" ? ub.rating : null,
      review: ub.review_raw?.trim() || null,
      hasSpoilers: Boolean(ub.review_has_spoilers),
      starred: Boolean(ub.starred),
      dateAdded: ub.date_added || null,
      lastReadDate: ub.last_read_date || latestRead?.finished_at || ub.first_read_date || null,
      updatedAt: ub.updated_at || null,
      title,
      slug: safeSlug(ub.book?.slug),
      authors: extractAuthors(ub.book?.cached_contributors),
      pages,
      releaseYear,
      releaseDate,
      format,
      progress,
      progressPages,
      coverUrl: safeHttpsUrl(img?.url),
      coverColor: safeHexColor(img?.color),
    });
  }

  return {
    rateLimit,
    data: {
      username: me?.username || opts.fallbackUsername,
      name: me?.name || opts.fallbackName,
      syncedAt: new Date().toISOString(),
      books,
    },
  };
}
