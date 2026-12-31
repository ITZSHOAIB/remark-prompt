import zhCN from "remark-prompt/labels/zh-CN";

const icon = (path) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}" stroke="#07f" stroke-width="3"/></svg>`)}`;

const parts = [
  ...["root", "title", "views", "view", "viewPreview", "viewMarkdown"],
  ...["preview", "source", "actions", "copy", "service", "menu", "menuList"],
  ...["menuText", "logos"],
  ...["icon", "label", "status", "details", "body", "long", "more"],
  ...["showAll", "showLess"],
];

// Exercise a configured default different from the package defaults.
export const promptOptions = {
  buttons: ["copy", "cursor"],
  icons: {
    "fixture-custom": icon("M4 12h16M12 4v16"),
    "fixture-link": { src: icon("M4 4l16 16"), fullColor: true },
  },
  iconOnly: ["fixture-custom"],
  classes: Object.fromEntries(parts.map((part) => [part, `own-${part}`])),
  customServices: {
    "fixture-custom": {
      label: "Fixture assistant",
      url: "https://assistant.example/ask?source=docs&q={prompt}",
    },
    "fixture-link": {
      label: "Fixture link",
      url: "https://assistant.example/#prompt={prompt}",
    },
  },
};

// One test page for each, since a layout is for the whole site.
export const layouts = {
  "raw-first": { views: ["raw", "prompt"], buttonsPosition: "bottom" },
  "prompt-only": { views: ["prompt"], buttonsPosition: "bottom" },
  "raw-only": { views: ["raw"] },
};
// Settings for one page. `chinese` has prompts of its own.
const pageSettings = { ...layouts, chinese: { labels: zhCN } };
const layoutOf = (path = "") =>
  Object.keys(pageSettings).find((name) => path.includes(`${name}.`)) ??
  "default";
const forEachLayout = (create) => ({
  default: create(promptOptions),
  ...Object.fromEntries(
    Object.entries(pageSettings).map(([name, layout]) => [
      name,
      create({ ...promptOptions, ...layout }),
    ]),
  ),
});

/** The remark plugin, with the layout of the page it is on. */
export const promptByPage = (remarkPrompt) =>
  function () {
    const transforms = forEachLayout((options) =>
      remarkPrompt.call(this, options),
    );
    return (tree, file) => transforms[layoutOf(file.path)](tree, file);
  };

/** The same for Sätteri. */
export const satteriByPage = (satteriPrompt) => {
  const entries = forEachLayout(satteriPrompt);
  return () => {
    const plugins = Object.fromEntries(
      Object.entries(entries).map(([name, entry]) => [name, entry()]),
    );
    const visit = (type) => (node, context) =>
      plugins[layoutOf(context.fileURL?.pathname)][type](node, context);
    return {
      ...plugins.default,
      code: visit("code"),
      containerDirective: visit("containerDirective"),
    };
  };
};
