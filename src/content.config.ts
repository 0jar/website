// Content Collections: https://docs.astro.build/en/guides/content-collections/
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { file, glob } from "astro/loaders";
import { supportedLanguages, type SupportedLanguage } from "@/lib/constants";

const localeCodes = supportedLanguages.map((l) => l.code) as [SupportedLanguage, ...SupportedLanguage[]];
const localeEnum = z.enum(localeCodes);
const single = (name: string) => glob({ pattern: `${name}.yaml`, base: "src/content/data" });
const list = (name: string) => file(`src/content/data/${name}.yaml`);

const httpUrlSchema = z.url({ protocol: /^https?$/ });
const contactUrlSchema = z.url({ protocol: /^(?:https?|mailto|xmpp|matrix|tel|sip)$/ });
const localOrHttpUrl = z.union([z.string().startsWith("/"), contactUrlSchema]);
const isoDateString = z.string().refine((val) => Number.isFinite(Date.parse(val)), { message: "Invalid date string" });
const optionalLocaleMap = z.partialRecord(localeEnum, z.string()).optional();

const i18nContent = z
  .object(Object.fromEntries(localeCodes.map((l) => [l, z.string().optional()])) as Record<SupportedLanguage, z.ZodOptional<z.ZodString>>)
  .refine((obj) => Object.values(obj).some((v) => typeof v === "string" && v.trim().length > 0), {
    message: "At least one language must be provided",
  });

const nowSchema = z.object({
  id: z.number(),
  category: z.string(),
  icon: z.string(),
  image: z.string().optional(),
  content: i18nContent,
  contentSecondary: i18nContent.optional(),
  date: isoDateString,
});

const contactLink = z.object({
  id: z.string(),
  name: z.string(),
  icon: z.string(),
  handle: z.string().optional(),
  localizedNames: optionalLocaleMap,
  localizedNotes: optionalLocaleMap,
});

const colorSwatch = z.object({ hex: z.string(), value: z.string() });
const fontSample = z.object({ key: z.string(), text: z.string() });

export const collections = {
  blog: defineCollection({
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
      language: localeEnum.default("en"),
      tags: z.array(z.string()).default([]),
      categories: z.array(z.string()).default([]),
      category: z.string().nullable().optional(),
      draft: z.boolean().default(false),
      alternates: z.array(z.object({ language: localeEnum, slug: z.string() })).optional(),
    }),
  }),

  about: defineCollection({
    loader: single("about"),
    schema: z.object({
      languages: z.array(z.object({ langKey: z.string(), level: z.string() })),
      dabblingLanguages: z.array(z.string()),
      mrz: z.array(z.string()),
      geekCode: z.object({
        code: z.string(),
        decodeUrl: httpUrlSchema,
      }),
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
  }),

  badges: defineCollection({
    loader: list("badges"),
    schema: z.object({
      id: z.string(),
      name: z.string(),
      src: z.string(),
      alt: z.string(),
      category: z.string(),
      url: localOrHttpUrl.nullable().optional(),
      description: z.string(),
      footer: z.boolean().optional(),
    }),
  }),

  books: defineCollection({
    loader: single("books"),
    schema: z.object({
      username: z.string(),
      name: z.string(),
      syncedAt: isoDateString.nullable(),
      books: z.array(
        z.object({
          id: z.number(),
          status: z.enum(["reading", "read", "want", "paused", "dnf"]),
          rating: z.number().nullable(),
          review: z.string().nullable(),
          hasSpoilers: z.boolean(),
          starred: z.boolean(),
          dateAdded: isoDateString.nullable(),
          lastReadDate: isoDateString.nullable(),
          updatedAt: isoDateString.nullable(),
          title: z.string(),
          slug: z.string().nullable(),
          authors: z.array(z.string()),
          pages: z.number().nullable(),
          releaseYear: z.number().nullable(),
          releaseDate: z.string().nullable(),
          format: z.string().nullable(),
          progress: z.number().nullable(),
          progressPages: z.number().nullable(),
          coverUrl: httpUrlSchema.nullable(),
          coverColor: z.string().nullable(),
        }),
      ),
    }),
  }),

  brand: defineCollection({
    loader: single("brand"),
    schema: z.object({
      colors: z.array(z.object({ key: z.string(), dark: colorSwatch, light: colorSwatch })),
      logos: z.array(z.object({ key: z.string(), src: z.string(), alt: z.string(), dimKey: z.string() })),
      fontSamples: z.array(fontSample),
      fonts: z.array(z.object({ key: z.string(), weight: z.string(), class: z.string(), link: httpUrlSchema, customSamples: z.array(fontSample).optional() })),
      usagePoints: z.array(z.string()),
    }),
  }),

  contact: defineCollection({
    loader: single("contact"),
    schema: z.object({
      contactLinks: z.array(contactLink.extend({ url: contactUrlSchema })),
      socialLinksData: z.array(contactLink.extend({ url: httpUrlSchema })),
      pronounsUrls: z.record(z.string(), httpUrlSchema),
      otherLinks: z.array(contactLink.extend({ url: httpUrlSchema.optional(), usePronounsUrls: z.boolean().optional() })),
      qrConfigs: z.array(
        z.object({ id: z.string(), name: z.string(), img: z.string(), desc: z.string(), link: httpUrlSchema.optional(), linkText: z.string().optional() }),
      ),
    }),
  }),

  guestbook: defineCollection({
    loader: single("guestbook"),
    schema: z.object({
      messages: z.array(
        z.object({
          name: z.string(),
          website: httpUrlSchema.optional(),
          social: z.string().optional(),
          location: z.string().optional(),
          camefrom: z.string().optional(),
          created_at: isoDateString,
          message: z.string(),
          reply: z.string().optional(),
          reply_date: isoDateString.optional(),
        }),
      ),
    }),
  }),

  now: defineCollection({ loader: list("now"), schema: nowSchema }),

  scrapbook: defineCollection({
    loader: list("scrapbook"),
    schema: z.object({ id: z.string(), hash: z.string(), date: z.coerce.date(), content: i18nContent }),
  }),

  uses: defineCollection({
    loader: single("uses"),
    schema: z.object({
      categories: z.array(
        z.object({
          title: z.string(),
          items: z.array(
            z.object({
              name: z.union([z.string(), i18nContent]),
              description: z.union([z.string(), i18nContent]).optional(),
              link: httpUrlSchema.optional(),
              apps: z
                .array(
                  z.object({
                    name: z.string(),
                    link: httpUrlSchema.optional(),
                    note: z.union([z.string(), i18nContent]).optional(),
                  }),
                )
                .optional(),
              hidden: z.boolean().optional(),
            }),
          ),
        }),
      ),
    }),
  }),

  webrings: defineCollection({
    loader: list("webrings"),
    schema: z.object({
      id: z.string(),
      name: z.string(),
      url: httpUrlSchema,
      previous: httpUrlSchema,
      random: httpUrlSchema.nullable(),
      next: httpUrlSchema,
      description: z.string().optional(),
      status: z.enum(["active", "pending"]),
    }),
  }),
};

export type NowItem = z.infer<typeof nowSchema>;
