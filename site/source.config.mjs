import { pageSchema } from "fumadocs-core/source/schema";
import { applyMdxPreset, defineDocs } from "fumadocs-mdx/config";
import rehypeCodeGroup from "rehype-code-group";
import remarkDirective from "remark-directive";
import remarkExample from "./lib/example.mjs";

export const docs = defineDocs({
  dir: "content",
  docs: {
    // The big title of a page, when it isn't the name in the page list.
    schema: pageSchema.extend({ heading: pageSchema.shape.description }),
    mdxOptions: applyMdxPreset({
      // Every tab comes from rehype-code-group.
      remarkCodeTabOptions: false,
      remarkNpmOptions: false,
      // Code is on a dark background in both color schemes.
      rehypeCodeOptions: {
        themes: { light: "github-dark-default", dark: "github-dark-default" },
      },
      remarkPlugins: (plugins) => [remarkDirective, remarkExample, ...plugins],
      rehypePlugins: (plugins) => [
        [rehypeCodeGroup, { assets: "none", diagnostics: "error" }],
        ...plugins,
      ],
    }),
  },
});
