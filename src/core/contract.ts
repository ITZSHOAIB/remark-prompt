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

/** Classes the bundled stylesheet styles. Every one must appear in `styles.css`. */
export const styledClasses = {
  root,
  title: `${root}-title`,
  views: `${root}-views`,
  viewMarkdown: `${root}-view-markdown`,
  preview: `${root}-preview`,
  source: `${root}-source`,
  actions: `${root}-actions`,
  copy: `${root}-copy`,
  service: `${root}-service`,
  status: `${root}-status`,
} as const;

/** Classes that exist for user CSS and scripts; the stylesheet leaves them alone. */
export const hookClasses = {
  details: `${root}-details`,
  body: `${root}-body`,
  view: `${root}-view`,
  viewPreview: `${root}-view-preview`,
} as const;

export const classes = { ...styledClasses, ...hookClasses } as const;

/** Attribute names, as written in HTML. */
export const attributes = {
  /** On the root: the prompt text, stored once. */
  prompt: "data-prompt",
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

export const selector = (name: string) => `.${name}`;
