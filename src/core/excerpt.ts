import type { Nodes, RootContent } from "mdast";

export interface Excerpt {
  /** How many lines show. */
  lines: number;
  /** Long on a phone only. */
  narrow: boolean;
}

// Shortening must hide at least this many lines, or it isn't worth a button.
const worthHiding = 6;
// Letters in a line. Both are high, so a guess is short rather than long.
const desktop = 110;
const phone = 55;

const textOf = (node: Nodes): string => {
  if (node.type === "break") return "\n";
  if ("value" in node) return node.value.replaceAll("\n", " ");
  return "children" in node ? node.children.map(textOf).join("") : "";
};

const stack = (nodes: Nodes[], columns: number, gap = 0.5) =>
  nodes.reduce((sum, node) => sum + height(node, columns) + gap, -gap);

/** Roughly how tall a node is, in lines of text. */
const height = (node: Nodes, columns: number): number => {
  switch (node.type) {
    // Its text is smaller, and long lines scroll instead of wrapping.
    case "code":
      return node.value.split("\n").length * 0.85;
    case "table":
      return node.children.length * 1.5;
    case "list":
      return stack(node.children, columns, node.spread ? 0.5 : 0);
    case "listItem":
      return Math.max(1, stack(node.children, columns, node.spread ? 0.5 : 0));
    case "blockquote":
      return stack(node.children, columns);
    default:
      return textOf(node)
        .split("\n")
        .reduce(
          (sum, line) => sum + Math.max(1, Math.ceil(line.length / columns)),
          0,
        );
  }
};

/** What is wrong with a number of lines, if anything. */
export const excerptProblem = (lines: unknown): string | undefined =>
  lines === false || (Number.isInteger(lines) && Number(lines) > 0)
    ? undefined
    : "use a whole number of lines, or false.";

/**
 * Whether to shorten this content to `lines`. Decided from its length while the
 * site is built, so the page doesn't move as it loads.
 */
export const excerptOf = (
  content: RootContent[],
  lines: number | false,
): Excerpt | undefined => {
  if (lines === false) return;
  const isLong = (columns: number) =>
    stack(content, columns) >= lines + worthHiding;
  if (isLong(desktop)) return { lines, narrow: false };
  if (isLong(phone)) return { lines, narrow: true };
};
