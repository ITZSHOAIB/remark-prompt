/** `prompt` is the rendered prompt, `raw` its exact Markdown. */
export type ViewOption = "prompt" | "raw";

export interface Layout {
  /** In order. The first one opens first; with only one, there is no switch. */
  views: readonly ViewOption[];
  buttonsPosition: "top" | "bottom";
}

const fail = (message: string): never => {
  throw new Error(`remark-prompt: ${message}`);
};

/** Check the options, so that a mistake stops the build. */
export const resolveLayout = ({
  views = ["prompt", "raw"],
  buttonsPosition = "top",
}: Partial<Layout>): Layout => {
  if (!Array.isArray(views) || !views.length)
    fail('views: list "prompt", "raw", or both.');
  for (const [i, view] of views.entries()) {
    if (view !== "prompt" && view !== "raw")
      fail(`views: unknown view "${view}".`);
    if (views.indexOf(view) !== i) fail(`views: "${view}" is listed twice.`);
  }
  if (buttonsPosition !== "top" && buttonsPosition !== "bottom")
    fail('buttonsPosition: use "top" or "bottom".');
  return { views, buttonsPosition };
};
