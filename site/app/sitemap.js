import { address, pagePath } from "../lib/markdown.mjs";
import { source } from "../lib/source.mjs";

export const dynamic = "force-static";

/** For the whole address, so with the landing page. */
export default function sitemap() {
  return [
    { url: `${address}/` },
    ...source.getPages().map((page) => ({ url: address + pagePath(page) })),
  ];
}
