import { remarkDirectiveAdmonition } from "fumadocs-core/mdx-plugins";
import { defineConfig } from "fumadocs-mdx/config";
import remarkDirective from "remark-directive";
import remarkPrompt from "remark-prompt";
import { promptByPage } from "../options.mjs";

export default defineConfig({
  mdxOptions: {
    remarkPlugins: (plugins) => [
      remarkDirective,
      promptByPage(remarkPrompt),
      remarkDirectiveAdmonition,
      ...plugins,
    ],
  },
});
