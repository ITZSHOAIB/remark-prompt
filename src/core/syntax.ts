import type { Node } from "mdast";
import { validId } from "./services.js";

export interface PromptMeta {
  title?: string;
  open: boolean;
  /** Words that may name services; the transform keeps the ones it knows. */
  services: string[];
  /** The `services` that may mean something else, so an unknown one is no mistake. */
  notServices: string[];
}

const titlePattern = /title=(?:"([^"]*)"|'([^']*)'|(\S+))/;

/** Read fence meta: `title="…"`, `open`, and service ids. */
export const parseMeta = (meta: string): PromptMeta => {
  const title = titlePattern.exec(meta);
  const words = meta.replace(titlePattern, "").split(/\s+/).filter(Boolean);
  const services = words.filter((word) => word !== "open" && word !== "title");
  return {
    title: title ? (title[1] ?? title[2] ?? title[3]) : undefined,
    open: words.includes("open"),
    services,
    notServices: services.filter((word) => !validId.test(word)),
  };
};

export interface DirectiveLike<Child extends Node> {
  name: string;
  attributes?: Record<string, string | null | undefined> | null;
  children: readonly Child[];
}

const isLabel = ({ data }: Node) =>
  data && "directiveLabel" in data && data.directiveLabel;

/**
 * Read a `:::prompt` container. The prompt text is the source between the
 * first and last child, so it stays exactly as written.
 */
export const readDirective = <Child extends Node>(
  node: DirectiveLike<Child>,
  source: string,
  labelText: (label: Child) => string,
): PromptMeta & { value: string } => {
  const label = node.children.find(isLabel);
  const body = node.children.filter((child) => !isLabel(child));
  const start = body[0]?.position?.start.offset;
  const end = body.at(-1)?.position?.end.offset;
  const attributes = node.attributes ?? {};
  const { title } = attributes;
  const services = Object.keys(attributes).filter(
    (name) => name !== "open" && name !== "title",
  );
  return {
    value:
      start === undefined || end === undefined ? "" : source.slice(start, end),
    title: title ?? (label ? labelText(label) : undefined),
    open: "open" in attributes,
    services,
    // `{.wide #intro}` arrives as `class` and `id`.
    notServices: services.filter(
      (name) => name === "class" || name === "id" || attributes[name],
    ),
  };
};
