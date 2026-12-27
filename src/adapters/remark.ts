import type { Root, RootContent } from "mdast";
import type { gfmToMarkdown } from "mdast-util-gfm";
import { visit } from "unist-util-visit";
import {
  createTransform,
  type RemarkPromptOptions,
} from "../core/transform.js";
import { plainWrappers } from "./plain.js";

type ToMarkdownExtension = ReturnType<typeof gfmToMarkdown>;
interface Processor {
  data?: () => { toMarkdownExtensions?: ToMarkdownExtension[] };
}

/** What the author wrote, for each block. */
const written = new WeakMap<object, RootContent>();

/** Fumadocs 16 writes the page back as Markdown after this plugin ran. */
const toMarkdown: ToMarkdownExtension = {
  handlers: {
    promptElement: (node, parent, state, info) => {
      const original = written.get(node);
      return original ? state.handle(original, parent, state, info) : "";
    },
  },
};

const textOf = (node: RootContent): string => {
  if ("value" in node && typeof node.value === "string") return node.value;
  return "children" in node ? node.children.map(textOf).join("") : "";
};

/**
 * ## remark-prompt
 * Turns ```` ```prompt ```` fences, and `:::prompt` containers when
 * remark-directive is in use, into prompt blocks: a collapsible preview, a
 * raw view, Copy, and "Open in Claude / ChatGPT / Cursor".
 */
export default function remarkPrompt(
  this: unknown,
  options: RemarkPromptOptions = {},
) {
  const forFile = createTransform(options);
  // Unified's processor. A host may call us without one.
  const data = (this as Processor | undefined)?.data?.();
  if (data)
    data.toMarkdownExtensions = [
      ...(data.toMarkdownExtensions ?? []),
      toMarkdown,
    ];

  return (
    tree: Root,
    file: {
      value?: unknown;
      path?: string;
      message?: (message: string, place?: RootContent["position"]) => unknown;
    },
  ) => {
    const source = String(file.value ?? "");
    const transform = forFile();

    visit(tree, (node, index, parent) => {
      if (!parent || index === undefined) return;
      if (node.type !== "code" && node.type !== "containerDirective") return;

      const warn = (message: string) => {
        file.message?.(message, node.position);
        // Docusaurus and Fumadocs drop file messages, so print it too.
        const { line, column } = node.position?.start ?? {};
        const place = [file.path, line, column].filter(Boolean).join(":");
        console.warn(["[remark-prompt]", place, message].join(" "));
      };
      const replacement =
        node.type === "code"
          ? transform.fence(node, warn)
          : transform.directive(node, {
              source: () => source,
              labelText: textOf,
              warn,
            });
      if (!replacement) return;

      const children: RootContent[] = parent.children;
      const block = plainWrappers(
        replacement,
        Boolean(file.path?.endsWith(".mdx")),
      );
      written.set(block, node);
      children[index] = block;
      return "skip";
    });
  };
}
