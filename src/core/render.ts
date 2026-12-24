import type { RootContent, Text } from "mdast";
import type { Button, Icon } from "./buttons.js";
import { classes, type PromptElement } from "./contract.js";
import { excerptOf } from "./excerpt.js";
import type { Layout, ViewOption } from "./layout.js";
import { parsePreview } from "./preview.js";
import { type ResolvedService, submittedAction } from "./services.js";
import type { PromptMeta } from "./syntax.js";

export interface Labels {
  /** Summary text when a prompt has no title. Default `"Prompt"`. */
  title: string;
  preview: string;
  markdown: string;
  copy: string;
  /** The menu's button. Default `"Open in"`. */
  menu: string;
  /** Accessible name of each service button; `{service}` is replaced. */
  open: string;
  /** The same, for a button that copies the prompt and opens the service. */
  copyAndOpen: string;
  /** The button under a long prompt. */
  showAll: string;
  /** The same button, when all of the prompt shows. */
  showLess: string;
  /** Accessible name of the Prompt/Raw switch. */
  view: string;
  /** Message after Copy. */
  copied: string;
  /** Message after copy-and-open; `{service}` is replaced. */
  pasteInto: string;
  /** Message when the browser refused to copy. */
  copyFailed: string;
}

type Properties = PromptElement["data"]["hProperties"];

const el = (
  tagName: string,
  properties: Properties,
  children: RootContent[] = [],
): PromptElement => ({
  type: "promptElement",
  data: { hName: tagName, hProperties: properties },
  children,
});

const text = (value: string): Text => ({ type: "text", value });

export interface PromptInput
  extends Omit<PromptMeta, "services" | "menu" | "notServices">,
    Layout {
  id: string;
  value: string;
  buttons: readonly Button[];
  /** How many lines of a long prompt show at first. */
  excerpt: number | false;
}

export interface ButtonLook {
  /** By service id, `copy` or `menu`. */
  icons: ReadonlyMap<string, Icon>;
  iconOnly: (id: string) => boolean;
}

/** Escaped so that an address can't end the CSS string it is in. */
const cssUrl = (src: string) =>
  `url("${src.replace(/["\\\n\r\f]/g, encodeURIComponent)}")`;

/**
 * What a button shows: its icon if it has one, and its text. Without the text,
 * `name` becomes a tooltip and the name screen readers use.
 */
const face = (
  icon: Icon | undefined,
  label: string,
  name: string,
  iconOnly: boolean,
): { properties: Properties; children: RootContent[] } => {
  if (!icon) return { properties: {}, children: [text(label)] };
  const image = el("span", {
    className: [classes.icon],
    style: icon.src && `--_icon: ${cssUrl(icon.src)}`,
    ariaHidden: "true",
    dataFullColor: icon.fullColor ? "" : undefined,
  });
  return iconOnly
    ? { properties: { ariaLabel: name, title: name }, children: [image] }
    : { properties: {}, children: [image, text(label)] };
};

// A function, so `$` in a service name is kept as written.
const forService = (template: string, label: string) =>
  template.replace("{service}", () => label);

/** The "Open in …" control: a form, a link, or a copy-and-open button. */
const serviceAction = (
  service: ResolvedService,
  value: string,
  labels: Labels,
  { icons, iconOnly }: ButtonLook,
): PromptElement => {
  const { id, label } = service;
  const action = submittedAction(service, value);
  const copies = action.kind === "copy";
  const ariaLabel = forService(
    copies ? labels.copyAndOpen : labels.open,
    label,
  );
  const { properties, children } = face(
    icons.get(id),
    label,
    ariaLabel,
    iconOnly(id),
  );
  const name = { ariaLabel, ...properties };
  const own = { className: [classes.service], dataService: id };
  if (action.kind === "form")
    return el(
      "form",
      { ...own, action: action.action, method: "get", target: "_blank" },
      [
        ...action.fields.map(([field, fixed]) =>
          el("input", { type: "hidden", name: field, value: fixed ?? value }),
        ),
        el("button", { type: "submit", ...name }, children),
      ],
    );
  if (action.kind === "link")
    return el(
      "a",
      {
        ...own,
        href: `${action.before}${encodeURIComponent(value)}${action.after}`,
        target: "_blank",
        rel: ["noopener", "noreferrer"],
        ...name,
      },
      children,
    );
  return el(
    "button",
    {
      type: "button",
      ...own,
      dataOpenUrl: action.url,
      dataCopiedMessage: forService(labels.pasteInto, label),
      ariaLabel,
      title: ariaLabel,
    },
    children,
  );
};

const buttonElements = (
  button: Button,
  { id, value }: Pick<PromptInput, "id" | "value">,
  labels: Labels,
  look: ButtonLook,
): PromptElement[] => {
  if (button.kind === "service")
    return [serviceAction(button.service, value, labels, look)];
  const label = labels[button.kind];
  const { properties, children } = face(
    look.icons.get(button.kind),
    label,
    label,
    look.iconOnly(button.kind),
  );
  if (button.kind === "copy")
    return [
      el(
        "button",
        {
          type: "button",
          className: [classes.copy],
          dataCopiedMessage: labels.copied,
          ...properties,
        },
        children,
      ),
    ];
  const listId = `${id}-menu`;
  return [
    el(
      "button",
      {
        type: "button",
        className: [classes.menu],
        popoverTarget: listId,
        ...properties,
      },
      children,
    ),
    el(
      "div",
      {
        className: [classes.menuList],
        id: listId,
        popover: "auto",
      },
      button.services.map((service) =>
        serviceAction(service, value, labels, {
          ...look,
          iconOnly: () => false,
        }),
      ),
    ),
  ];
};

/** Build the prompt block as mdast nodes carrying element hints. */
export const buildPrompt = (
  {
    id,
    value,
    title,
    open,
    buttons,
    excerpt,
    views,
    buttonsPosition,
  }: PromptInput,
  labels: Labels,
  look: ButtonLook,
): PromptElement => {
  const choice = (view: ViewOption, i: number) => {
    const [name, className] =
      view === "prompt"
        ? (["preview", classes.viewPreview] as const)
        : (["markdown", classes.viewMarkdown] as const);
    return [
      el("input", {
        type: "radio",
        name: `${id}-view`,
        id: `${id}-${name}`,
        value: name,
        checked: i === 0 || undefined,
        className: [classes.view, className],
      }),
      el("label", { htmlFor: [`${id}-${name}`] }, [text(labels[name])]),
    ];
  };
  const content = (name: string, children: RootContent[]) => {
    const long = excerptOf(children, excerpt);
    return el(
      "div",
      {
        className: long ? [name, classes.long] : [name],
        style: long && `--_lines: ${long.lines}`,
        dataNarrow: long?.narrow ? "" : undefined,
      },
      children,
    );
  };
  const contents = views.map((view) =>
    view === "prompt"
      ? content(classes.preview, parsePreview(value))
      : // A plain code block, so the site's own highlighter renders it.
        content(classes.source, [
          { type: "code", lang: "markdown", meta: null, value },
        ]),
  );
  const isLong = contents.some(({ data }) => data.hProperties.style);

  const root: Properties = {
    className: [classes.root],
    id,
    dataButtons: buttonsPosition === "bottom" ? "bottom" : undefined,
    dataPrompt: value,
  };
  return el("div", root, [
    el("details", { className: [classes.details], open: open || undefined }, [
      el("summary", { className: [classes.title] }, [
        text(title ?? labels.title),
      ]),
      el("div", { className: [classes.body] }, [
        ...(views.length > 1
          ? [
              el(
                "div",
                {
                  className: [classes.views],
                  role: "radiogroup",
                  ariaLabel: labels.view,
                },
                views.flatMap(choice),
              ),
            ]
          : []),
        ...contents,
        // Empty: whether it is open decides how much of the views shows.
        ...(isLong
          ? [
              el("details", { className: [classes.more] }, [
                el("summary", {}, [
                  el("span", { className: [classes.showAll] }, [
                    text(labels.showAll),
                  ]),
                  el("span", { className: [classes.showLess] }, [
                    text(labels.showLess),
                  ]),
                ]),
              ]),
            ]
          : []),
      ]),
    ]),
    el(
      "div",
      { className: [classes.actions] },
      buttons.flatMap((button) =>
        buttonElements(button, { id, value }, labels, look),
      ),
    ),
    // Empty until the client script fills it. `status` is a polite live region.
    el("div", {
      className: [classes.status],
      role: "status",
      dataFailedMessage: labels.copyFailed,
    }),
  ]);
};
