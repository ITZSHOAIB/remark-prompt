import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import promptAssets from "remark-prompt/astro";
import { satteriPrompt } from "remark-prompt/satteri";
import { promptOptions } from "../options.mjs";

export default defineConfig({
  site: "https://remark-prompt.sohab.dev",
  base: "/starlight/",
  trailingSlash: "always",
  markdown: {
    processor: satteri({ mdastPlugins: [satteriPrompt(promptOptions)] }),
  },
  integrations: [
    starlight({
      title: "remark-prompt on Starlight",
      // Only the demo page. The test pages are reached by address.
      sidebar: [{ label: "Prompts in your docs", slug: "" }],
    }),
    mdx(),
    promptAssets(),
  ],
});
