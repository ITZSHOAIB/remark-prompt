import remarkPrompt from "remark-prompt";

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
 * Turns `<Example label="…">` into tabs. Inside it is the Markdown an author
 * writes, as a code block, and then the site's config if it needs one. The
 * package makes the preview from those two, so they can't differ from it.
 */
export default function remarkExample() {
  const parse = (text) => this.parse(text);
  return (tree) => {
    tree.children = tree.children.map((node, index) => {
      if (node.name !== "Example") return node;
      const { label, color = "leaf" } = Object.fromEntries(
        node.attributes.map(({ name, value }) => [name, value]),
      );
      const [written, config] = node.children;
      const options = config
        ? new Function("remarkPrompt", `return ${config.value}`)((it) => it)
        : {};
      const preview = parse(written.value);
      remarkPrompt(options)(preview, {
        value: written.value,
        path: "example.mdx",
        message(problem) {
          throw new Error(`Example "${label}": ${problem}`);
        },
      });
      // Each example numbers its blocks from 0.
      const blocks = JSON.parse(
        JSON.stringify(preview.children).replace(
          /remark-prompt-(?=\d)/g,
          `example-${index}-`,
        ),
      );
      return {
        type: "example",
        data: {
          hName: "div",
          hProperties: { className: ["example", color] },
        },
        children: [
          paragraph(`:::: code-group label="${label}"`),
          ...tab("Preview", ...blocks),
          ...tab("Markdown", written),
          ...(config ? tab("Config", config) : []),
          paragraph("::::"),
        ],
      };
    });
  };
}
