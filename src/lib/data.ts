import { getCollection, getEntry, type CollectionEntry } from "astro:content";

export async function getData<C extends "now" | "webrings" | "badges" | "scrapbook">(name: C) {
  const entries = await getCollection(name);
  return entries.map((entry): CollectionEntry<C>["data"] => entry.data);
}

export async function getSingle<C extends "about" | "books" | "brand" | "contact" | "guestbook" | "uses">(name: C): Promise<CollectionEntry<C>["data"]> {
  const entry = await getEntry(name, name);
  if (!entry) throw new Error(`Missing singleton data collection: ${name}`);
  return entry.data;
}

export async function getNowItems() {
  return (await getData("now")).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
