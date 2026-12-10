# Developing Jarema's digital garden

See the [README](README.md) for the site overview.

## Local development

Use Node.js 22.23.4 or newer and pnpm 12. Python 3 runs the static-output tests.

```sh
pnpm install
pnpm dev
```

The development server listens at `http://localhost:4321`. The site builds to `dist/`.

| Command | Purpose |
| --- | --- |
| `pnpm check` | Run Astro and TypeScript checks. |
| `pnpm lint` | Check code formatting with Prettier. |
| `pnpm format` | Format source files with Prettier. |
| `pnpm test` | Validate i18n keys, run `pnpm check` and `pnpm build:fast`, then validate local links, feeds, the sitemap, and embedded JSON. |
| `pnpm build` | Build the site with Webmentions from webmention.io and Hardcover data. |
| `pnpm build:fast` | Build the site without fetching Webmentions or Hardcover. |
| `pnpm build:neo` | Build the Neocities output and upload via the Neocities CLI. |
| `pnpm sync:books` | Fetch Hardcover bookshelf data and write to `src/content/data/books.yaml`. |
| `pnpm astro preview` | Serve the production build locally. |

## Architecture

This is a static Astro website using `.astro` components and vanilla TypeScript for interactive features.

- Use `.astro` for static content, layouts, and pages, shared UI components are under `src/components/ui/`. Tailwind CSS handles styling.
- Interactive features like games, live listening status and the command palette use plain TypeScript modules under `src/lib/`. The [command bar](src/components/layout/CommandBar.astro) loads its action list on demand when opened.
- The [middleware](src/middleware.ts) reads the locale from the URL and sets `Astro.locals.lang`.
- The [blog post page](src/pages/blog/%5B...slug%5D.astro) uses a browser script to turn standalone images into figures with captions based on their alt text.

## Project structure

```text
public/
├── fonts/            # Self-hosted web fonts
├── keys/             # Public PGP and SSH keys
├── cursor/           # Custom cursor GIFs
├── robots.txt        # Ask bad robots to go away politely :D
├── site.webmanifest  # Manifest file
└── ...               # Other static assets
scripts/              # Standalone maintenance scripts
src/
├── components/       # Astro components
├── content/          # Markdown posts (blog/) and YAML data (data/)
├── content.config.ts # Content collection schemas
├── i18n/             # Translations and language utilities
├── layouts/          # Main and retro site layouts
├── lib/              # Shared utilities, constants, API clients, command palette and games
├── middleware.ts     # Locale detection
├── pages/            # Pages, localised routes, feeds, and sitemap
└── styles/           # Global styling
tests/                # i18n and static-output checks
```

## Development

### Configuration

The site is forkable without having to dig through much of the source code. Most of the personal identity details, site metadata, and configuration flags are separated from the UI components.

- Edit site identity, navigation, and public service credentials in the [site constants](src/lib/constants/index.ts). Set your fork’s canonical URL there and in the [Astro configuration](astro.config.mjs).
- For Hardcover data, get an API key at [the API Access page](https://hardcover.app/account/api) (**grant only read perms to your profile and books**), copy [.env.example](.env.example) to `.env` and set HARDCOVER_API_TOKEN. Run `pnpm sync:books` to update [src/content/data/books.yaml](src/content/data/books.yaml) locally. You don't need the token set on Netlify or Vercel unless you want live fetches on every build, the site reads the `books.yaml` file when no token is set.
- Add posts under [the blog collection](src/content/blog) and edit structured site data under [`src/content/data/`](src/content/data). The [content schemas](src/content.config.ts) define the fields for every collection.
- Put shared static assets in [public](public). Posts can also keep local images alongside their Markdown files.

### Blog post frontmatter

```yaml
---
title: "Post title"           # Required
date: "2025-01-08"            # Required
written: "2025-01-06"         # Optional
updated: "2025-01-10"         # Optional
excerpt: "Brief description"  # Optional
language: "en"                # Default: "en"
mood: "optimistic"            # Default: "contemplative"
catApproved: true             # Default: true
readingTime: 5                # Optional, in minutes
tags: ["tag1", "tag2"]        # Optional array
categories: ["coding", "guides"]  # Optional array
draft: false                  # Default: false
alternates:                   # Optional, for multilingual posts
  - language: et
    slug: estonian-article
  - language: vi
    slug: vietnamese-article
---

Your content goes here.
```

Use `src/content/blog/YYYY/MM/slug.md` or `src/content/blog/slug.md`.

### Theming

Dark mode is the default, the site stores the theme preference in local storage. Theme variables live in [the global stylesheet](src/styles/globals.css).

### Internationalisation (i18n)

- Add translations to the [locale dictionaries](src/i18n/translations). Use [`T.astro`](src/components/ui/T.astro) for static translations.
- English routes stay at the root, other languages use prefixes defined by the [routing helpers](src/i18n/routing.ts).
- Client-side language helpers are in [`client.ts`](src/i18n/client.ts).

### Feeds and SEO

- Feed routes include [RSS](src/pages/rss.xml.js), [Atom](src/pages/atom.xml.js) and [JSON Feed](src/pages/feed.json.js).
- The [sitemap route](src/pages/sitemap.xml.js) lists generated pages.

## Deployment

Netlify and Vercel deploy from the [GitHub mirror](https://github.com/0jar/website) using [netlify.toml](netlify.toml) and [vercel.json](vercel.json). Astro generates static output and enables the Netlify adapter when NETLIFY variable is set. The guestbook uses Netlify Forms.

Run `NEOCITIES=1 pnpm build:fast` to build the English interface without localised route prefixes. Posts retain their original languages. `pnpm build:neo` uses the Neocities CLI to publish the build and prune obsolete remote files.

## External integrations

- [IndieAuth](https://indieauth.com)
- Webmentions from [webmention.io](https://webmention.io)
- The homepage and now page load:
  + Listening data from [ListenBrainz](https://listenbrainz.org), live lyrics can be parsed when criterias match
  + Cover art from the [iTunes Search API](https://itunes.apple.com), rendered via *.mzstatic.com
  + Status updates from [status.cafe](https://status.cafe)
  + Mood indicator from [imood](https://imood.com)
- The books page reads from [`src/content/data/books.yaml`](src/content/data/books.yaml) by default, or fetches live from the [Hardcover](https://hardcover.app) [GraphQL API](https://docs.hardcover.app/api/getting-started/) during `pnpm build` when HARDCOVER_API_TOKEN is set. Book covers are loaded from assets.hardcover.app.
- The about page embeds a [MapTiler](https://www.maptiler.com/) map.
- The chat page embeds [iframe.chat](https://iframe.chat).
- Netlify and Vercel proxy the Umami analytics script under `/stats/*`.
