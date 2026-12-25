import type { Node } from "mdast";
import { validId } from "./services.js";
import { settingNames, type WrittenSettings } from "./settings.js";

export interface PromptMeta {
  title?: string;
  open: boolean;
  /** Your own classes, separated by spaces. */
  className?: string;
  settings: WrittenSettings;
  /** Words that may be `copy` or name services; the transform keeps those. */
  services: string[];
  /** The same, for what follows the word `menu`. Absent without that word. */
  menu?: string[];
  /** The `services` that may mean something else, so an unknown one is no mistake. */
  notServices: string[];
}

const keywords = new Set<string>(["open", "title", "menu", ...settingNames]);

/** Split the words at `menu`, and leave out the other ones we know. */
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

const valued = new RegExp(
  `(title|(?<!\\S)(?:class|${settingNames.join("|")}))=(?:"([^"]*)"|'([^']*)'|(\\S*))`,
  "g",
);

type Values = WrittenSettings & { title?: string; class?: string };

const pickSettings = (values: Values): WrittenSettings =>
  Object.fromEntries(
    settingNames
      .filter((name) => name in values)
      .map((name) => [name, values[name]]),
  );

/** Read fence meta: `title="…"`, `class="…"`, `open`, settings and services. */
export const parseMeta = (meta: string): PromptMeta => {
  const values: Values = {};
  const rest = meta.replace(valued, (_, name, double, single, bare) => {
    // `title=` alone isn't a title.
    if (name !== "title" || bare !== "")
      values[name as keyof Values] ??= double ?? single ?? bare;
    return "";
  });
  const words = rest.split(/\s+/).filter(Boolean);
  for (const name of settingNames)
    if (words.includes(name)) values[name] ??= "";
  return {
    title: values.title,
    className: values.class,
    settings: pickSettings(values),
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
  const values: Values = Object.fromEntries(
    names.map((name) => [name, attributes[name] ?? ""]),
  );
  return {
    value:
      start === undefined || end === undefined ? "" : source.slice(start, end),
    title: title ?? (label ? labelText(label) : undefined),
    className: values.class,
    settings: pickSettings(values),
    open: "open" in attributes,
    ...readServices(names),
    // `{.wide #intro}` arrives as `class` and `id`.
    notServices: names.filter(
      (name) => name === "class" || name === "id" || attributes[name],
    ),
  };
};
