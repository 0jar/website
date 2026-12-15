import typography from "@tailwindcss/typography";

const proseColors = {
  body: "hsl(var(--foreground) / var(--body-opacity))",
  headings: "hsl(var(--foreground))",
  lead: "hsl(var(--muted-foreground))",
  links: "hsl(var(--primary))",
  bold: "hsl(var(--foreground))",
  counters: "hsl(var(--muted-foreground))",
  bullets: "hsl(var(--primary) / 0.85)",
  hr: "hsl(var(--border))",
  quotes: "hsl(var(--foreground) / var(--body-opacity))",
  "quote-borders": "hsl(var(--primary) / 0.7)",
  captions: "hsl(var(--muted-foreground))",
  code: "hsl(var(--foreground))",
  "th-borders": "hsl(var(--border))",
  "td-borders": "hsl(var(--border) / 0.6)",
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  darkMode: "class",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        body: "hsl(var(--foreground) / var(--body-opacity))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        xl: "calc(var(--radius) + 4px)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        heading: ["var(--font-personal-heading)"],
        body: ["var(--font-personal-body)"],
        sans: ["var(--font-system)"],
        monaspice: ["var(--font-monaspice)", "monospace"],
        "zh-hans": ["var(--font-zh-hans)", "ui-sans-serif", "system-ui", "sans-serif"],
        "vi-hani": ["var(--font-vi-hani)", "serif"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
        pop: {
          "0%": { transform: "scale(0.8)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.5s ease-out",
        blink: "blink 3s infinite",
        pop: "pop 0.15s ease-out",
      },
      typography: {
        DEFAULT: {
          css: {
            ...Object.fromEntries(
              Object.entries(proseColors).flatMap(([k, v]) => [
                [`--tw-prose-${k}`, v],
                [`--tw-prose-invert-${k}`, v],
              ]),
            ),
            "code::before": { content: "none" },
            "code::after": { content: "none" },
            "blockquote p:first-of-type::before": { content: "none" },
            "blockquote p:last-of-type::after": { content: "none" },
            "h1, h2, h3, h4": { letterSpacing: "-0.015em", scrollMarginTop: "5rem" },
            blockquote: { fontStyle: "normal", fontWeight: "400" },
            ":not(pre) > code": {
              backgroundColor: "color-mix(in srgb, hsl(var(--muted)) 75%, hsl(var(--background)))",
              border: "1px solid hsl(var(--border) / 0.7)",
              borderRadius: "0.375rem",
              padding: "0.125rem 0.375rem",
              fontSize: "0.875em",
              fontWeight: "400",
              overflowWrap: "break-word",
            },
            pre: {
              borderRadius: "var(--radius)",
              border: "1px solid hsl(var(--border) / 0.7)",
              padding: "0.875rem 1rem",
              lineHeight: "1.65",
            },
            thead: {
              backgroundColor: "color-mix(in srgb, hsl(var(--muted)) 45%, hsl(var(--background)))",
              "--text-bg": "transparent",
            },
            "thead th, tbody td": { padding: "0.5rem 0.75rem" },
          },
        },
      },
    },
  },
  plugins: [typography],
};
