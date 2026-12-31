import type { RootContent } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import { visit } from "unist-util-visit";

/**
 * Astro and rehype-slug take every `<h1>` to `<h6>` for a heading of the page:
 * it gets an id and a place in the table of contents. So a prompt's headings
 * are headings to screen readers only.
 */
export const headingRole = (level: number) => ({
  role: "heading",
  ariaLevel: String(level),
});

/**
 * The preview is parsed as CommonMark + GFM on its own, never as the page's
 * MDX, so `<NAME>` and `{var}` in a prompt can't break it. HTML shows as text.
 */
export const parsePreview = (value: string) => {
  const tree = fromMarkdown(value, {
    extensions: [gfm()],
    mdastExtensions: [gfmFromMarkdown()],
  });
  visit(tree, (node, index, parent) => {
    // Relative to the prompt, so another plugin would read the wrong page text.
    delete node.position;
    if (node.type === "heading")
      node.data = { hName: "div", hProperties: headingRole(node.depth) };
    if (node.type === "html" && parent && index !== undefined) {
      const children: RootContent[] = parent.children;
      children[index] = { type: "text", value: node.value };
    }
  });
  return tree.children;
};
