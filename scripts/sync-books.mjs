import { renameSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fetchHardcoverBookshelf } from "../src/lib/hardcover-api.ts";

const snapshotPath = resolve(process.cwd(), "src/content/data/books.yaml");
const scalarKeys = [
  "status",
  "rating",
  "review",
  "hasSpoilers",
  "starred",
  "dateAdded",
  "lastReadDate",
  "updatedAt",
  "title",
  "slug",
  "pages",
  "releaseYear",
  "releaseDate",
  "format",
  "progress",
  "progressPages",
  "coverUrl",
  "coverColor",
];

const unsafeYamlWordRe =
  /^(?:true|false|null|yes|no|on|off|y|n|~|---|\.\.\.|[+-]?(?:\.inf|\.nan|0x[0-9a-f]+|0o[0-7]+|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)|\d{4}-\d{2}-\d{2}.*)$/i;
const safePlainScalarRe = /^[A-Za-z0-9_][A-Za-z0-9_./:+-]*$/;

const yamlScalar = (val) => {
  if (val === null || val === undefined) return "null";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "null";
  if (typeof val === "boolean") return String(val);
  const str = String(val);
  if (safePlainScalarRe.test(str) && !unsafeYamlWordRe.test(str) && !str.includes(": ") && !str.endsWith(":")) {
    return str;
  }
  return JSON.stringify(str);
};

function toBooksYaml(snapshot) {
  const lines = [
    `username: ${yamlScalar(snapshot.username)}`,
    `name: ${yamlScalar(snapshot.name)}`,
    `syncedAt: ${yamlScalar(snapshot.syncedAt)}`,
    snapshot.books.length ? "books:" : "books: []",
  ];
  for (const book of snapshot.books) {
    if (typeof book.id !== "number" || !Number.isInteger(book.id)) {
      throw new Error(`Invalid book id: ${String(book.id)}`);
    }
    lines.push(`  - id: ${book.id}`);
    for (const key of scalarKeys) {
      if (key === "pages") {
        lines.push(book.authors.length ? "    authors:" : "    authors: []");
        for (const name of book.authors) lines.push(`      - ${yamlScalar(name)}`);
      }
      lines.push(`    ${key}: ${yamlScalar(book[key])}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

const token = process.env.HARDCOVER_API_TOKEN?.trim() ?? "";
if (!token) {
  console.error("HARDCOVER_API_TOKEN is not set in the environment or .env");
  process.exit(1);
}

try {
  const { data, rateLimit } = await fetchHardcoverBookshelf(token, {
    userAgent: "hardcover-books-sync",
    fallbackUsername: "user",
    fallbackName: "User",
  });

  const tmpPath = `${snapshotPath}.tmp.${process.pid}`;
  try {
    writeFileSync(tmpPath, toBooksYaml(data), "utf8");
    renameSync(tmpPath, snapshotPath);
  } catch (err) {
    try {
      unlinkSync(tmpPath);
    } catch {}
    throw err;
  }
  console.log(`Synced ${data.books.length} books for @${data.username} to src/content/data/books.yaml${rateLimit ? ` | RateLimit: ${rateLimit}` : ""}`);
} catch (err) {
  console.error(`Failed to sync Hardcover bookshelf: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
