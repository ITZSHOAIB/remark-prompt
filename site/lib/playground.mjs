/** What the playground can change, and the code that makes the same block. */
export const assistants = {
  copy: "Copy",
  claude: "Claude",
  chatgpt: "ChatGPT",
  cursor: "Cursor",
  gemini: "Gemini",
  "github-copilot": "GitHub Copilot",
  copilot: "Microsoft Copilot",
  grok: "Grok",
  mistral: "Mistral",
  perplexity: "Perplexity",
  deepseek: "DeepSeek",
  doubao: "豆包",
  kimi: "Kimi",
  qwen: "Qwen",
};

/** Easy to see on white and on black, and behind white text. */
export const colors = {
  Blue: "#2563eb",
  Green: "#15803d",
  Pink: "#db2777",
  Orange: "#c2410c",
  Purple: "#7c3aed",
};

export const start = {
  title: "Review my pull request",
  prompt: `Review the changes on this branch.

- Start with bugs, then anything hard to read.
- Say what **you** would change, and why.
- Skip what a linter already finds.`,
  theme: "",
  accent: "",
  copyColor: "",
  corners: "",
  buttons: [
    { id: "copy", menu: false },
    { id: "claude", menu: false },
    { id: "chatgpt", menu: false },
  ],
  icons: "",
  place: "",
  views: "",
};

const channels = (hex) =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

/** Black or white, whichever is easier to read on a color. */
const textOn = (hex) => {
  const [red, green, blue] = channels(hex).map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  const light = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return light > 0.179 ? "#000" : "#fff";
};

/** The chameleon's skin in a color. */
export const skinOf = (hex) => {
  const toward = (end, part) =>
    `#${channels(hex)
      .map((value) => Math.round(value + (end - value) * part))
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("")}`;
  return {
    base: toward(0, 0.35),
    lit: toward(255, 0.45),
    band: toward(0, 0.65),
  };
};

/** The buttons in order. The menu goes where its first assistant is. */
const listButtons = (buttons) => {
  const menu = buttons.filter((button) => button.menu).map(({ id }) => id);
  return buttons.flatMap(({ id, menu: inMenu }) => {
    if (!inMenu) return [id];
    return id === menu[0] ? [{ menu }] : [];
  });
};

/** The plugin's options, with only what differs from the defaults. */
const optionsOf = ({ buttons, icons, place, views }) => {
  const list = listButtons(buttons);
  const usual = listButtons(start.buttons);
  return {
    ...(JSON.stringify(list) !== JSON.stringify(usual) && { buttons: list }),
    ...(icons === "only" && { iconOnly: true }),
    ...(icons === "none" && { icons: false }),
    ...(place && { buttonsPosition: place }),
    ...(views && { views: views.split(",") }),
  };
};

/** As people write it: names without quotes, and long lists on many lines. */
const print = (value, indent = "") => {
  const isList = Array.isArray(value);
  if (!isList && typeof value !== "object") return JSON.stringify(value);
  const [open, close] = isList ? "[]" : "{}";
  const items = (deeper) =>
    Object.entries(value).map(
      ([name, item]) => (isList ? "" : `${name}: `) + print(item, deeper),
    );
  const gap = isList ? "" : " ";
  const short = `${open}${gap}${items(indent).join(", ")}${gap}${close}`;
  if (short.length + indent.length < 56) return short;
  const inner = `${indent}  `;
  return `${open}\n${items(inner)
    .map((item) => `${inner}${item},\n`)
    .join("")}${indent}${close}`;
};

const cssOf = ({ theme, accent, copyColor, corners }) => {
  const variables = [
    accent && `accent: ${accent}`,
    copyColor && `copy-background: ${copyColor}`,
    copyColor && `copy-color: ${textOn(copyColor)}`,
    corners && `radius: ${corners}`,
  ].filter(Boolean);
  return [
    theme && `@import "remark-prompt/themes/${theme}.css";`,
    variables.length &&
      `:root {\n${variables.map((line) => `  --remark-prompt-${line};\n`).join("")}}`,
  ]
    .filter(Boolean)
    .join("\n\n");
};

/** What to copy. The preview is made from this, so the two can't differ. */
export const codeOf = (state) => {
  const { title, prompt } = state;
  // Longer than any fence in the prompt.
  const ticks = prompt.match(/`{3,}/g) ?? [];
  const fence = "`".repeat(Math.max(2, ...ticks.map((t) => t.length)) + 1);
  // A title can't hold quotes and backticks. Markdown reads the others.
  const name = title
    .replace(/["`]/g, "'")
    .replace(/\\|&(?=#?\w+;)/g, "\\$&")
    .trim();
  const options = optionsOf(state);
  return {
    options,
    markdown: `${fence}prompt ${name && `title="${name}" `}open\n${prompt}\n${fence}`,
    config: Object.keys(options).length
      ? `remarkPrompt(${print(options)});`
      : "",
    css: cssOf(state),
  };
};
