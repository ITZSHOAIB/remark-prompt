import { type State, toHast } from "mdast-util-to-hast";
import { classes, type PromptElement } from "../core/contract.js";

type Element = Extract<ReturnType<typeof toHast>, { type: "element" }>;

const isPreview = ({ data }: PromptElement) =>
  [data.hProperties.className].flat().includes(classes.preview);

/**
 * MDX swaps elements for the theme's components, except JSX the author wrote.
 * Our elements carry MDX's private mark for that, so they stay plain HTML. The
 * Markdown inside them isn't marked, so it still gets the theme's components.
 */
const toElement = (element: PromptElement, id: string): Element =>
  toHast(element, {
    // Keeps footnote ids apart from the page's and other prompts'.
    clobberPrefix: `${id}-`,
    handlers: {
      promptElement: (state: State, node: PromptElement): Element =>
        // On its own, so footnotes are listed inside the preview.
        isPreview(node) && node !== element
          ? toElement(node, id)
          : {
              type: "element",
              tagName: node.data.hName,
              properties: node.data.hProperties as Element["properties"],
              children: state.all(node) as Element["children"],
              data: { _mdxExplicitJsx: true } as Element["data"],
            },
    },
  }) as Element;

/**
 * The same block with its content as finished hast. A remark plugin can't mark
 * the outer element itself, only what's in `hChildren`.
 */
export const plainWrappers = (block: PromptElement): PromptElement => ({
  ...block,
  data: {
    ...block.data,
    hChildren: toElement(block, String(block.data.hProperties.id)).children,
  },
  children: [],
});
