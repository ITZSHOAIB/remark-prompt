import { loader } from "fumadocs-core/source";
import { pageSchema } from "fumadocs-core/source/schema";
import { defineDocs } from "fumadocs-mdx/macro";

const docs = defineDocs({
  dir: "content",
  docs: {
    // The big title of a page, when it isn't the name in the page list.
    schema: pageSchema.extend({ heading: pageSchema.shape.description }),
    // The search index and the Markdown pages read every page anyway.
    async: false,
  },
});

export const source = loader({
  baseUrl: "/",
  source: docs.toFumadocsSource(),
});
