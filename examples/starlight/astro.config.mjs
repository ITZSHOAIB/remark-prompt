import { satteri } from "@astrojs/markdown-satteri";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import promptAssets from "remark-prompt/astro";
import { satteriPrompt } from "remark-prompt/satteri";

export default defineConfig({
  markdown: {
    processor: satteri({ mdastPlugins: [satteriPrompt()] }),
  },
  integrations: [starlight({ title: "My docs" }), promptAssets()],
});
