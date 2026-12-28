import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import remarkPrompt from "remark-prompt";
import zhCN from "remark-prompt/labels/zh-CN";
import { scopeCss } from "./scope.mjs";

const { resolve } = createRequire(import.meta.url);
const read = (path) => readFileSync(resolve(path), "utf8");
const variables = (css) => css.match(/--remark-prompt-[\w-]+/g) ?? [];
const known = new Set(variables(read("remark-prompt/styles.css")));

const chineseImport = /^import zhCN from "remark-prompt\/labels\/zh-CN";\s+/;

/** A site's CSS, for the block of one example instead of the whole page. */
const cssFor = (name, css) => {
  const wrong = variables(css).find((variable) => !known.has(variable));
  if (wrong) throw new Error(`there is no ${wrong}`);
  return scopeCss(css, `.${name}`, read);
};

const paragraph = (value) => ({
  type: "paragraph",
  children: [{ type: "text", value }],
});
// The syntax of rehype-code-group's tabs.
const tab = (label, ...content) => [
  paragraph(`::: code-tab label="${label}"`),
  ...content,
  paragraph(":::"),
];

/**
 * Turns `<Example label="…">` into tabs. Inside it are code blocks: the Markdown
 * an author writes, and the site's config (`js`) and CSS if it needs them. The
 * package makes the preview from those, so they can't differ from it. A config may
 * import the Chinese texts.
 */
export default function remarkExample() {
  const parse = (text) => this.parse(text);
  return (tree) => {
    tree.children = tree.children.map((node, index) => {
      if (node.name !== "Example") return node;
      const { label, color = "leaf" } = Object.fromEntries(
        node.attributes.map(({ name, value }) => [name, value]),
      );
      const [written, config, css] = ["md", "js", "css"].map((lang) =>
        node.children.find((child) => child.lang === lang),
      );
      const fail = (problem) => {
        throw new Error(`Example "${label}": ${problem}`);
      };
      const name = `example-${index}`;
      let style = "";
      try {
        if (css) style = cssFor(name, css.value);
      } catch ({ message }) {
        fail(message);
      }
      const options = config
        ? new Function(
            "remarkPrompt",
            "zhCN",
            `return ${config.value.replace(chineseImport, "")}`,
          )((it) => it, zhCN)
        : {};
      const preview = parse(written.value);
      remarkPrompt(options)(preview, {
        value: written.value,
        path: "example.mdx",
        message: fail,
      });
      // Each example numbers its blocks from 0.
      const blocks = JSON.parse(
        JSON.stringify(preview.children).replace(
          /remark-prompt-(?=\d)/g,
          `${name}-`,
        ),
      );
      return {
        type: "example",
        data: {
          hName: "div",
          hProperties: { className: ["example", name, color] },
        },
        children: [
          {
            type: "exampleStyle",
            data: {
              hName: "style",
              hChildren: [{ type: "text", value: style }],
            },
          },
          paragraph(`:::: code-group label="${label}"`),
          ...tab("Preview", ...blocks),
          ...tab("Markdown", written),
          ...(config ? tab("Config", config) : []),
          ...(css ? tab("CSS", css) : []),
          paragraph("::::"),
        ],
      };
    });
  };
}
