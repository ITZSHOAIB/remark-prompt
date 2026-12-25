/** `prompt` is the rendered prompt, `raw` its exact Markdown. */
export type ViewOption = "prompt" | "raw";

export interface Layout {
  /** In order. The first one opens first; with only one, there is no switch. */
  views: readonly ViewOption[];
  buttonsPosition: "top" | "bottom";
}

/** What is wrong with a list of views, if anything. */
export const viewsProblem = (views: unknown): string | undefined => {
  if (!Array.isArray(views) || !views.length)
    return 'list "prompt", "raw", or both.';
  for (const [i, view] of views.entries()) {
    if (view !== "prompt" && view !== "raw") return `unknown view "${view}".`;
    if (views.indexOf(view) !== i) return `"${view}" is listed twice.`;
  }
};

export const positionProblem = (position: unknown): string | undefined =>
  position === "top" || position === "bottom"
    ? undefined
    : 'use "top" or "bottom".';
