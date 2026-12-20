import { defineConfig } from "astro/config";
import tailwind from "tailwindcss";
import autoprefixer from "autoprefixer";
import netlify from "@astrojs/netlify";

export default defineConfig({
  site: "https://jarema.me",
  output: "static",
  prefetch: false,
  ...(process.env.NETLIFY ? { adapter: netlify() } : {}),

  security: {
    csp: {
      directives: [
        "default-src 'none'",
        "connect-src 'self' jarema.me gateway.umami.is cloud.umami.is",
        "font-src 'self'",
        "img-src 'self'",
        "manifest-src 'self'",
        "media-src 'self'",
        "base-uri 'self'",
        "upgrade-insecure-requests",
      ],
    },
  },

  redirects: {
    "/blog/default-apps-2024": "/blog/2024/07/app-defaults-2024/",
  },

  markdown: {
    shikiConfig: {
      transformers: [
        {
          span(node) {
            if (typeof node.properties?.style === "string" && /#6a737d/i.test(node.properties.style)) {
              node.properties.style = node.properties.style.replace(/#6a737d/gi, "#959da5");
            }
          },
        },
      ],
    },
  },

  vite: { css: { postcss: { plugins: [tailwind(), autoprefixer()] } } },

  image: {
    remotePatterns: [{ hostname: "moods.imood.com" }, { hostname: "ytimg.com" }, { hostname: "rcd.gg" }],
  },
});
