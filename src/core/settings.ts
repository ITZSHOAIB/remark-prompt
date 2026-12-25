import { excerptProblem } from "./excerpt.js";
import { type Layout, positionProblem, viewsProblem } from "./layout.js";

/** `default` is the look without a theme. The others are in `src/themes`. */
const themes = ["card", "line", "minimal", "terminal", "default"];

/** What one prompt can set for itself, over the site's options. */
export interface PromptSettings extends Partial<Layout> {
  theme?: string;
  excerpt?: number | false;
  iconOnly?: boolean;
}

type Name = keyof PromptSettings;

/** As written in Markdown. Empty for a name without a value. */
export type WrittenSettings = Partial<Record<Name, string>>;

/** The value of each setting, and what is wrong with it, if anything. */
const readers: Record<Name, (written: string) => [unknown, string?]> = {
  theme: (name) => [
    name,
    themes.includes(name)
      ? undefined
      : "use card, line, minimal, terminal or default.",
  ],
  views: (list) => {
    const views = list
      .split(",")
      .map((view) => view.trim())
      .filter(Boolean);
    return [views, viewsProblem(views)];
  },
  buttonsPosition: (position) => [position, positionProblem(position)],
  excerpt: (written) => {
    if (written === "false") return [false];
    const lines = /^\d+$/.test(written) ? Number(written) : Number.NaN;
    return [lines, excerptProblem(lines)];
  },
  iconOnly: (written) => [
    written !== "false",
    ["", "true", "false"].includes(written) ? undefined : "use true or false.",
  ],
};

export const settingNames = Object.keys(readers) as Name[];

/** Read a prompt's settings, leaving out the wrong ones with a warning. */
export const readSettings = (
  settings: WrittenSettings,
  warn: (message: string) => void,
): PromptSettings => {
  const read: Partial<Record<Name, unknown>> = {};
  for (const name of settingNames) {
    const written = settings[name];
    if (written === undefined) continue;
    const [value, problem] = readers[name](written);
    if (problem) warn(`${name}=${written}: ${problem}`);
    else read[name] = value;
  }
  return read as PromptSettings;
};
