import { writeFileSync } from "node:fs";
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

const yamlScalar = (val) => {
  if (val === null || val === undefined) return "null";
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  const str = String(val);
  if (/^[A-Za-z0-9_./:@+-]+$/.test(str) && !/^(true|false|null|yes|no|on|off|~|\d+(\.\d+)?|\d{4}-\d{2}-\d{2}.*)$/i.test(str)) {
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

const { data, rateLimit } = await fetchHardcoverBookshelf(token, {
  userAgent: "hardcover-books-sync",
  fallbackUsername: "user",
  fallbackName: "User",
});

writeFileSync(snapshotPath, toBooksYaml(data));
console.log(`Synced ${data.books.length} books for @${data.username} to src/content/data/books.yaml${rateLimit ? ` | RateLimit: ${rateLimit}` : ""}`);
