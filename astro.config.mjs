import { defineConfig } from "astro/config";
import tailwind from "tailwindcss";
import autoprefixer from "autoprefixer";
import netlify from "@astrojs/netlify";

export default defineConfig({
  site: "https://jarema.me",
  output: "static",
  prefetch: { defaultStrategy: "tap" },
  ...(process.env.NETLIFY ? { adapter: netlify() } : {}),

  redirects: {
    "/blog/default-apps-2024": "/blog/2024/07/app-defaults-2024/",
  },

  vite: { css: { postcss: { plugins: [tailwind(), autoprefixer()] } } },

  image: {
    remotePatterns: [{ hostname: "moods.imood.com" }, { hostname: "ytimg.com" }, { hostname: "rcd.gg" }],
  },
});
