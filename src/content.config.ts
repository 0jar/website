// Content Collections: https://docs.astro.build/en/guides/content-collections/
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import { supportedLanguages, type SupportedLanguage } from "@/lib/constants";

const localeCodes = supportedLanguages.map((l) => l.code);

const i18nContent = z
  .object(Object.fromEntries(localeCodes.map((l) => [l, z.string().optional()])) as Record<SupportedLanguage, z.ZodOptional<z.ZodString>>)
  .refine((obj) => Object.values(obj).some((v) => typeof v === "string" && v.trim().length > 0), {
    message: "At least one language must be provided",
  });

const usesItem = z.object({
  name: z.string(),
  description: z.union([z.string(), i18nContent]).optional(),
  link: z.string().optional(),
});

const nowSchema = z.object({
  id: z.number(),
  category: z.string(),
  icon: z.string(),
  image: z.string().optional(),
  content: i18nContent,
  contentSecondary: i18nContent.optional(),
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
    content: i18nContent,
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

const about = defineCollection({
  loader: glob({ pattern: "about.yaml", base: "src/content/data" }),
  schema: z.object({
    hardcoverUrl: z.string(),
    languages: z.array(z.object({ langKey: z.string(), level: z.string() })),
    dabblingLanguages: z.array(z.string()),
    mrz: z.array(z.string()),
    fastfetch: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        rows: z.array(z.object({ label: z.string(), value: z.string().optional(), i18nKey: z.string().optional() })),
      }),
    ),
    terminalSwatches: z.array(z.string()),
    elsewhere: z.array(z.enum(["now", "colophon", "tools", "blog", "contact", "guestbook"])),
    interests: z.array(z.object({ id: z.string(), content: i18nContent })),
    commits: z.array(
      z.object({
        hash: z.string(),
        date: z.coerce.date(),
        tree: z.string().optional(),
        parent: z.string().optional(),
        content: i18nContent,
        badges: z.array(z.string()).default([]),
      }),
    ),
  }),
});

export const collections = {
  blog,
  scrapbook,
  about,
  now,
  uses,
  webrings,
};

export type NowItem = z.infer<typeof nowSchema>;
export type UsesItem = z.infer<typeof usesItem>;
export type UsesCategory = z.infer<typeof usesSchema>;
export type WebringItem = z.infer<typeof webringsSchema>;
