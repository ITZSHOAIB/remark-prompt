import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import promptAssets from "remark-prompt/astro";
import { satteriPrompt } from "remark-prompt/satteri";
import { promptOptions } from "../options.mjs";
import { groups } from "../pages.mjs";

export default defineConfig({
  site: "https://remark-prompt.sohab.dev",
  base: "/starlight/",
  trailingSlash: "always",
  publicDir: "../brand",
  markdown: {
    processor: satteri({ mdastPlugins: [satteriPrompt(promptOptions)] }),
  },
  integrations: [
    starlight({
      title: "Acme Mail",
      logo: { src: "../brand/logo.svg" },
      favicon: "/logo.svg",
      customCss: ["./src/custom.css"],
      // Only the demo pages. The test pages are reached by address.
      sidebar: groups.map(({ label, pages }) => ({
        label,
        items: pages.map((page) => (page === "index" ? "" : page)),
      })),
    }),
    mdx(),
    promptAssets(),
  ],
});
