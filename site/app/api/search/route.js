import { createFromSource } from "fumadocs-core/search/server";
import { source } from "../../../lib/source.mjs";

export const revalidate = false;

// Written to a file at build time, and searched in the browser.
export const { staticGET: GET } = createFromSource(source, {
  buildIndex({ url, data }) {
    const { title, description, structuredData } = data;
    return {
      id: url,
      url,
      title,
      description,
      structuredData: {
        ...structuredData,
        // Without the lines that mark where a tab starts and ends.
        contents: structuredData.contents.filter(
          ({ content }) => !/^:{3,4}( code-|$)/.test(content.trim()),
        ),
      },
    };
  },
});
