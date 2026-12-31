import { type State, toHast } from "mdast-util-to-hast";
import { classes, type PromptElement } from "../core/contract.js";
import { headingRole } from "../core/preview.js";

type Element = Extract<ReturnType<typeof toHast>, { type: "element" }>;

const isPreview = ({ data }: PromptElement) =>
  [data.hProperties.className].flat().includes(classes.preview);

/**
 * React sites would take `checked` as fixed and stop the reader switching views.
 * `defaultChecked` only sets the start, but exists only in JSX, so `.md` files,
 * which may become plain HTML, leave it to the client script.
 */
const startChecked = (
  { checked, ...properties }: PromptElement["data"]["hProperties"],
  jsx: boolean,
) =>
  (checked && jsx
    ? { ...properties, defaultChecked: true }
    : properties) as Element["properties"];

/**
 * MDX swaps elements for the theme's components, except JSX the author wrote.
 * Our elements carry MDX's private mark for that, so they stay plain HTML. The
 * Markdown inside them isn't marked, so it still gets the theme's components.
 */
const toElement = (element: PromptElement, id: string, jsx: boolean): Element =>
  toHast(element, {
    // Keeps footnote ids apart from the page's and other prompts'.
    clobberPrefix: `${id}-`,
    footnoteLabelTagName: "div",
    footnoteLabelProperties: { className: ["sr-only"], ...headingRole(2) },
    handlers: {
      promptElement: (state: State, node: PromptElement): Element =>
        // On its own, so footnotes are listed inside the preview.
        isPreview(node) && node !== element
          ? toElement(node, id, jsx)
          : {
              type: "element",
              tagName: node.data.hName,
              properties: startChecked(node.data.hProperties, jsx),
              children: state.all(node) as Element["children"],
              data: { _mdxExplicitJsx: true } as Element["data"],
            },
    },
  }) as Element;

/**
 * The same block with its content as finished hast. A remark plugin can't mark
 * the outer element itself, only what's in `hChildren`.
 */
export const plainWrappers = (
  block: PromptElement,
  jsx: boolean,
): PromptElement => ({
  ...block,
  data: {
    ...block.data,
    hChildren: toElement(block, String(block.data.hProperties.id), jsx)
      .children,
  },
  children: [],
});
