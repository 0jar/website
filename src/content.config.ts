// Content Collections: https://docs.astro.build/en/guides/content-collections/
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { supportedLanguages, type SupportedLanguage } from "@/lib/constants";

const localeCodes = supportedLanguages.map((l) => l.code);

const i18nContent = z.object(Object.fromEntries(localeCodes.map((l) => [l, z.string()])) as Record<SupportedLanguage, z.ZodString>);

const i18nContentOptional = z.object(
  Object.fromEntries(localeCodes.map((l) => [l, l === "en" ? z.string() : z.string().optional()])) as { en: z.ZodString } & Record<
    Exclude<SupportedLanguage, "en">,
    z.ZodOptional<z.ZodString>
  >,
);

const usesItem = z.object({
  name: z.string(),
  description: z.union([z.string(), i18nContentOptional]).optional(),
  link: z.string().optional(),
});

const nowSchema = z.object({
  id: z.number(),
  category: z.string(),
  icon: z.string(),
  image: z.string().optional(),
  content: i18nContent,
  contentSecondary: i18nContentOptional.optional(),
  date: z.string(),
});

const usesSchema = z.object({
  title: z.string(),
  icon: z.string(),
  items: z.array(usesItem),
});

const webringsSchema = z.object({
  name: z.string(),
  url: z.string(),
  previous: z.string(),
  random: z.string().nullable(),
  next: z.string(),
  description: z.string().optional(),
  status: z.enum(["active", "pending"]),
});

const blog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "src/content/blog" }),
  schema: z.object({
    title: z.string(),
    excerpt: z.string().optional(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    written: z.coerce.date().optional(),
    mood: z.string().default("contemplative"),
    catApproved: z.boolean().default(true),
    readingTime: z.number().optional(),
    language: z.string().default("en"),
    tags: z.array(z.string()).default([]),
    categories: z.array(z.string()).default([]),
    category: z.string().nullable().optional(),
    draft: z.boolean().default(false),
    alternates: z.array(z.object({ language: z.string(), slug: z.string() })).optional(),
  }),
});

const scrapbook = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "src/content/scrapbook" }),
  schema: z.object({
    hash: z.string(),
    date: z.coerce.date(),
    content: i18nContentOptional,
  }),
});

const aboutCommit = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "src/content/about/logs" }),
  schema: z.object({
    hash: z.string(),
    date: z.coerce.date(),
    tree: z.string().optional(),
    parent: z.string().optional(),
    content: i18nContentOptional,
    badges: z.array(z.string()).default([]),
  }),
});

const now = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "src/content/now" }),
  schema: nowSchema,
});

const uses = defineCollection({
  loader: glob({ pattern: ["**/*.json", "!hidden.json"], base: "src/content/uses" }),
  schema: usesSchema,
});

const webrings = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "src/content/webrings" }),
  schema: webringsSchema,
});

const aboutInterests = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "src/content/about/interests" }),
  schema: z.object({
    id: z.string(),
    order: z.number(),
    content: i18nContentOptional,
  }),
});

export const collections = {
  blog,
  scrapbook,
  aboutCommit,
  now,
  uses,
  webrings,
  aboutInterests,
};

export type NowItem = z.infer<typeof nowSchema>;
export type UsesItem = z.infer<typeof usesItem>;
export type UsesCategory = z.infer<typeof usesSchema>;
export type WebringItem = z.infer<typeof webringsSchema>;
