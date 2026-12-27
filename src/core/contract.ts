import type { Data, Parent } from "mdast";

/** An mdast node rendered as a real element through `data.hName`. */
export interface PromptElement extends Parent {
  type: "promptElement";
  data: Data & { hName: string; hProperties: Record<string, unknown> };
}

declare module "mdast" {
  interface BlockContentMap {
    promptElement: PromptElement;
  }

  interface RootContentMap {
    promptElement: PromptElement;
  }
}

/**
 * The markup contract. The stylesheet, the browser client and user CSS
 * overrides all depend on these names, so changing one is a semver change.
 */
const root = "remark-prompt";

/** Every one must appear in `styles.css`. */
export const classes = {
  root,
  title: `${root}-title`,
  views: `${root}-views`,
  view: `${root}-view`,
  viewPreview: `${root}-view-preview`,
  viewMarkdown: `${root}-view-markdown`,
  preview: `${root}-preview`,
  source: `${root}-source`,
  actions: `${root}-actions`,
  copy: `${root}-copy`,
  service: `${root}-service`,
  menu: `${root}-menu`,
  /** The words on the menu's button, when it also has logos. */
  menuText: `${root}-menu-text`,
  logos: `${root}-logos`,
  menuList: `${root}-menu-list`,
  icon: `${root}-icon`,
  /** Around the words of the title and of each button. */
  label: `${root}-label`,
  /** Added by the client script. */
  tooltip: `${root}-tooltip`,
  status: `${root}-status`,
  details: `${root}-details`,
  body: `${root}-body`,
  /** On a view that opens shortened. */
  long: `${root}-long`,
  /** Around the button that shows the rest. */
  more: `${root}-more`,
  showAll: `${root}-show-all`,
  showLess: `${root}-show-less`,
} as const;

/** Attribute names, as written in HTML. */
export const attributes = {
  /** On the root: the prompt text, stored once. */
  prompt: "data-prompt",
  /** On the root: the theme of this prompt only. */
  theme: "data-prompt-theme",
  /** On the root: `bottom` when the buttons are below the prompt. */
  buttons: "data-buttons",
  /** Around a logo on the menu's button: the id of its service. */
  logo: "data-logo",
  /** On a copy-and-open button: copy the prompt, then open this URL. */
  openUrl: "data-open-url",
  /** On a button for two seconds after it copied. */
  copied: "data-copied",
  /** On a button after the clipboard refused, until the next copy. */
  copyFailed: "data-copy-failed",
  /** On each button that copies: what the status says afterwards. */
  copiedMessage: "data-copied-message",
  /** On the status: what it says when copying failed. */
  failedMessage: "data-failed-message",
} as const;

/** The parts a site can add its own classes to. The tooltip isn't in the HTML. */
export type PromptPart = Exclude<keyof typeof classes, "tooltip">;

export const selector = (name: string) => `.${name}`;
