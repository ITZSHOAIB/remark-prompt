import type { Node } from "mdast";
import { validId } from "./services.js";

export interface PromptMeta {
  title?: string;
  open: boolean;
  /** Words that may name services; the transform keeps the ones it knows. */
  services: string[];
  /** The same, for what follows the word `menu`. Absent without that word. */
  menu?: string[];
  /** The `services` that may mean something else, so an unknown one is no mistake. */
  notServices: string[];
}

const keywords = new Set(["open", "title", "menu"]);

/** Split the words at `menu`, and leave out the ones that aren't services. */
const readServices = (words: string[]) => {
  const at = words.indexOf("menu");
  const services = (part: string[]) =>
    part.filter((word) => !keywords.has(word));
  return at === -1
    ? { services: services(words) }
    : {
        services: services(words.slice(0, at)),
        menu: services(words.slice(at)),
      };
};

const titlePattern = /title=(?:"([^"]*)"|'([^']*)'|(\S+))/;

/** Read fence meta: `title="…"`, `open`, and service ids. */
export const parseMeta = (meta: string): PromptMeta => {
  const title = titlePattern.exec(meta);
  const words = meta.replace(titlePattern, "").split(/\s+/).filter(Boolean);
  return {
    title: title ? (title[1] ?? title[2] ?? title[3]) : undefined,
    open: words.includes("open"),
    ...readServices(words),
    notServices: words.filter((word) => !validId.test(word)),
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
  const names = Object.keys(attributes);
  return {
    value:
      start === undefined || end === undefined ? "" : source.slice(start, end),
    title: title ?? (label ? labelText(label) : undefined),
    open: "open" in attributes,
    ...readServices(names),
    // `{.wide #intro}` arrives as `class` and `id`.
    notServices: names.filter(
      (name) => name === "class" || name === "id" || attributes[name],
    ),
  };
};
