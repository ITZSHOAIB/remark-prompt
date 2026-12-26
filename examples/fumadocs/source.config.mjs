import { defineConfig } from "fumadocs-mdx/config";
import remarkPrompt from "remark-prompt";

export default defineConfig({
  mdxOptions: {
    remarkPlugins: (plugins) => [remarkPrompt, ...plugins],
  },
});
