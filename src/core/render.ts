import type { RootContent, Text } from "mdast";
import type { Button, Icon } from "./buttons.js";
import { classes, type PromptElement, type PromptPart } from "./contract.js";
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

/**
 * For a part that only means something on screen. Tools that turn a page into
 * Markdown, such as starlight-llms-txt, leave it out.
 */
const screenOnly = { dataMdast: "ignore" };

const text = (value: string): Text => ({ type: "text", value });

export interface PromptInput
  extends Pick<PromptMeta, "title" | "open">,
    Layout {
  id: string;
  value: string;
  buttons: readonly Button[];
  /** This prompt's own classes. */
  className: readonly string[];
  /** Only this prompt's. A site's theme is a stylesheet. */
  theme?: string;
  /** How many lines of a long prompt show at first. */
  excerpt: number | false;
}

export interface ButtonLook {
  /** By service id, `copy` or `menu`. */
  icons: ReadonlyMap<string, Icon>;
  iconOnly: (id: string) => boolean;
  /** The site's own classes for a part. */
  classes: (part: PromptPart) => readonly string[];
}

/** Our class for a part, then the site's. */
const part = (name: PromptPart, look: ButtonLook) => [
  classes[name],
  ...look.classes(name),
];

/** Only the site's, for the element a reader clicks when ours is on another. */
const own = (look: ButtonLook, ...names: PromptPart[]) => {
  const className = names.flatMap((name) => look.classes(name));
  return className.length ? { className } : {};
};

/** Escaped so that an address can't end the CSS string it is in. */
const cssUrl = (src: string) =>
  `url("${src.replace(/["\\\n\r\f]/g, encodeURIComponent)}")`;

/** Only our class, unless `className` is given. */
const image = (icon: Icon, className: string[] = [classes.icon]) =>
  el("span", {
    className,
    style: icon.src && `--_icon: ${cssUrl(icon.src)}`,
    ariaHidden: "true",
    dataFullColor: icon.fullColor ? "" : undefined,
  });

const words = (value: string, look: ButtonLook) =>
  el("span", { className: part("label", look) }, [text(value)]);

/**
 * What a button shows: its icon if it has one, and its text. Without the text,
 * `name` becomes a tooltip and the name screen readers use.
 */
const face = (
  icon: Icon | undefined,
  label: string,
  name: string,
  iconOnly: boolean,
  look: ButtonLook,
): { properties: Properties; children: RootContent[] } => {
  if (!icon) return { properties: {}, children: [words(label, look)] };
  const shown = image(icon, part("icon", look));
  return iconOnly
    ? { properties: { ariaLabel: name, title: name }, children: [shown] }
    : { properties: {}, children: [shown, words(label, look)] };
};

/** With more buttons in the row, a phone shows only the services' logos. */
const maxNames = 3;
const maxLogos = 3;

/**
 * The same for the menu: the logos of its first services instead of our icon,
 * and how many more there are.
 */
const menuFace = (
  services: readonly ResolvedService[],
  label: string,
  look: ButtonLook,
): ReturnType<typeof face> => {
  const icon = look.icons.get("menu");
  const iconOnly = look.iconOnly("menu");
  const logos = services
    .flatMap(({ id }) => {
      const logo = look.icons.get(id);
      return logo ? [el("span", { dataLogo: id }, [image(logo)])] : [];
    })
    .slice(0, maxLogos);
  if (!icon || icon.src || !logos.length)
    return face(icon, label, label, iconOnly, look);
  const others = services.length - logos.length;
  const stack = el(
    "span",
    { className: part("logos", look), ariaHidden: "true" },
    others ? [...logos, el("span", {}, [text(`+${others}`)])] : logos,
  );
  return iconOnly
    ? { properties: { ariaLabel: label, title: label }, children: [stack] }
    : {
        properties: {},
        children: [
          el("span", { className: part("menuText", look) }, [text(label)]),
          stack,
        ],
      };
};

// A function, so `$` in a service name is kept as written.
const forService = (template: string, label: string) =>
  template.replace("{service}", () => label);

/** The "Open in …" control: a form, a link, or a copy-and-open button. */
const serviceAction = (
  service: ResolvedService,
  value: string,
  labels: Labels,
  look: ButtonLook,
  mayHideName: boolean,
): PromptElement => {
  const { id, label } = service;
  const action = submittedAction(service, value);
  const copies = action.kind === "copy";
  const ariaLabel = forService(
    copies ? labels.copyAndOpen : labels.open,
    label,
  );
  const { properties, children } = face(
    look.icons.get(id),
    label,
    ariaLabel,
    look.iconOnly(id),
    look,
  );
  const title = mayHideName && look.icons.has(id) ? ariaLabel : undefined;
  const name = { ariaLabel, title, ...properties };
  const marks = { className: part("service", look), dataService: id };
  if (action.kind === "form")
    return el(
      "form",
      {
        className: [classes.service],
        dataService: id,
        // Screen readers would say "section" before the button.
        role: "none",
        action: action.action,
        method: "get",
        target: "_blank",
      },
      [
        ...action.fields.map(([field, fixed]) =>
          el("input", { type: "hidden", name: field, value: fixed ?? value }),
        ),
        el(
          "button",
          { type: "submit", ...own(look, "service"), ...name },
          children,
        ),
      ],
    );
  if (action.kind === "link")
    return el(
      "a",
      {
        ...marks,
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
      ...marks,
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
  mayHideNames: boolean,
): PromptElement[] => {
  if (button.kind === "service")
    return [serviceAction(button.service, value, labels, look, mayHideNames)];
  const label = labels[button.kind];
  const { properties, children } =
    button.kind === "menu"
      ? menuFace(button.services, label, look)
      : face(look.icons.get("copy"), label, label, look.iconOnly("copy"), look);
  if (button.kind === "copy")
    return [
      el(
        "button",
        {
          type: "button",
          className: part("copy", look),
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
        className: part("menu", look),
        popoverTarget: listId,
        ...properties,
      },
      children,
    ),
    el(
      "div",
      {
        className: part("menuList", look),
        id: listId,
        popover: "auto",
      },
      button.services.map((service) =>
        serviceAction(
          service,
          value,
          labels,
          { ...look, iconOnly: () => false },
          false,
        ),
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
    className,
    theme,
    excerpt,
    views,
    buttonsPosition,
  }: PromptInput,
  labels: Labels,
  look: ButtonLook,
): PromptElement => {
  const choice = (view: ViewOption, i: number) => {
    const [name, kind] =
      view === "prompt"
        ? (["preview", "viewPreview"] as const)
        : (["markdown", "viewMarkdown"] as const);
    return [
      el("input", {
        type: "radio",
        name: `${id}-view`,
        id: `${id}-${name}`,
        value: name,
        checked: i === 0 || undefined,
        className: [classes.view, classes[kind]],
      }),
      el("label", { htmlFor: [`${id}-${name}`], ...own(look, "view", kind) }, [
        text(labels[name]),
      ]),
    ];
  };
  const content = (name: "preview" | "source", children: RootContent[]) => {
    const long = excerptOf(children, excerpt);
    return el(
      "div",
      {
        className: [...part(name, look), ...(long ? part("long", look) : [])],
        style: long && `--_lines: ${long.lines}`,
        dataNarrow: long?.narrow ? "" : undefined,
        // The source has the prompt as it was written.
        ...(name === "preview" && views.includes("raw") ? screenOnly : {}),
      },
      children,
    );
  };
  const contents = views.map((view) =>
    view === "prompt"
      ? content("preview", parsePreview(value))
      : // A plain code block, so the site's own highlighter renders it.
        content("source", [
          { type: "code", lang: "markdown", meta: null, value },
        ]),
  );
  const isLong = contents.some(({ data }) => data.hProperties.style);

  const root: Properties = {
    className: [...part("root", look), ...className],
    id,
    dataPromptTheme: theme,
    dataButtons: buttonsPosition === "bottom" ? "bottom" : undefined,
    dataPrompt: value,
  };
  return el("div", root, [
    el(
      "details",
      { className: part("details", look), open: open || undefined },
      [
        el("summary", { className: part("title", look) }, [
          words(title ?? labels.title, look),
        ]),
        el("div", { className: part("body", look) }, [
          ...(views.length > 1
            ? [
                el(
                  "div",
                  {
                    className: part("views", look),
                    role: "radiogroup",
                    ariaLabel: labels.view,
                    ...screenOnly,
                  },
                  views.flatMap(choice),
                ),
              ]
            : []),
          ...contents,
          // Empty: whether it is open decides how much of the views shows.
          ...(isLong
            ? [
                el("details", { className: [classes.more], ...screenOnly }, [
                  el("summary", own(look, "more"), [
                    el("span", { className: part("showAll", look) }, [
                      text(labels.showAll),
                    ]),
                    el("span", { className: part("showLess", look) }, [
                      text(labels.showLess),
                    ]),
                  ]),
                ]),
              ]
            : []),
        ]),
      ],
    ),
    el(
      "div",
      { className: part("actions", look), ...screenOnly },
      buttons.flatMap((button) =>
        buttonElements(
          button,
          { id, value },
          labels,
          look,
          buttons.length > maxNames,
        ),
      ),
    ),
    // Empty until the client script fills it. `status` is a polite live region.
    el("div", {
      className: part("status", look),
      role: "status",
      dataFailedMessage: labels.copyFailed,
      ...screenOnly,
    }),
  ]);
};
