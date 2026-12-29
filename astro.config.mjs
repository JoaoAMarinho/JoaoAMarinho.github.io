// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";

const pkgFont = (pkg, file) => `@fontsource-variable/${pkg}/files/${file}`;

export default defineConfig({
  site: "https://joaoamarinho.github.io",
  output: "static",
  integrations: [sitemap({ filter: (page) => !page.endsWith("/404/") })],
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Archivo",
      cssVariable: "--font-archivo",
      fallbacks: ["sans-serif"],
      options: {
        variants: [{ src: [pkgFont("archivo", "archivo-latin-wdth-normal.woff2")], weight: "100 900", stretch: "62% 125%", style: "normal", display: "swap" }],
      },
    },
    {
      provider: fontProviders.local(),
      name: "Martian Mono",
      cssVariable: "--font-martian",
      fallbacks: ["monospace"],
      options: {
        variants: [{ src: [pkgFont("martian-mono", "martian-mono-latin-wght-normal.woff2")], weight: "100 800", style: "normal", display: "swap" }],
      },
    },
  ],
});
