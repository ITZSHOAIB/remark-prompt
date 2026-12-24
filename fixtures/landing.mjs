// Builds the start page and the 404 page from demo/ into demo-dist/. Every
// prompt block on them is made here by the built package, and the setup steps
// and the list of services come from the README, so they can't fall behind it.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { build } from "vite";
import remarkPrompt from "../dist/index.js";

const read = async (path) =>
  (await readFile(new URL(path, import.meta.url), "utf8")).replaceAll(
    "\r\n",
    "\n",
  );
const folder = (path) => fileURLToPath(new URL(path, import.meta.url));
const escapeHtml = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const between = (text, start, end) => text.split(start)[1].split(end)[0];

const written = {
  hero: `\`\`\`prompt title="Add dark mode" open claude cursor
Add a dark mode toggle to my app.

- Save the choice in \`localStorage\`
- Follow the system setting at first
\`\`\``,
  editor: `\`\`\`prompt title="Fix a failing test" open claude chatgpt
Find out why \`<TEST_NAME>\` fails, and fix the cause.

- Run it **on its own** first
- Don't change the test to make it pass
\`\`\``,
};

const themes = ["card", "line", "minimal", "terminal"];
const layouts = {
  Row: `remarkPrompt({
  buttons: ["copy", "claude", "chatgpt", "cursor"],
});`,
  Menu: `remarkPrompt({
  buttons: ["copy", "claude", { menu: ["chatgpt", "cursor", "gemini"] }],
});`,
  Icons: `remarkPrompt({
  buttons: ["copy", "claude", "chatgpt", "cursor"],
  iconOnly: true,
});`,
};
// The setting a visitor copies is the one that made the block beside it.
const optionsOf = (setting) =>
  new Function("remarkPrompt", `return ${setting}`)((options) => options);

let blocks = 0;
async function render(markdown, options) {
  const html = String(
    await unified()
      .use(remarkParse)
      .use(remarkPrompt, options)
      .use(remarkRehype)
      .use(rehypeStringify)
      .process(markdown),
  );
  // Each call numbers its blocks from 0.
  return html.replaceAll("remark-prompt-0", `prompt-${blocks++}`);
}

const repository = "https://github.com/ITZSHOAIB/remark-prompt";
const snippet = (code, name = "Copy the code") =>
  `<div class="snippet"><pre tabindex="0"><code>${escapeHtml(code)}</code></pre><button type="button" class="copy needs-js" aria-label="${name}">Copy</button></div>`;

async function setups(readme) {
  const sections = between(readme, "## Setup\n", "\n## Services\n")
    .split("\n### ")
    .slice(1);
  return Object.fromEntries(
    await Promise.all(
      sections.map(async (section) => {
        const [name] = section.split("\n", 1);
        const text = section
          .slice(name.length)
          .replace(/^> \[!\w+\]\n/gm, "")
          .replaceAll("](#", `](${repository}#`);
        const html = String(
          await unified()
            .use(remarkParse)
            .use(remarkRehype)
            .use(rehypeStringify)
            .process(text),
        );
        return [
          name,
          html.replace(
            /<pre><code[^>]*>([\s\S]*?)\n<\/code><\/pre>/g,
            '<div class="snippet"><pre tabindex="0"><code>$1</code></pre><button type="button" class="copy needs-js" aria-label="Copy the code">Copy</button></div>',
          ),
        ];
      }),
    ),
  );
}

async function services(readme) {
  const rows = [
    ...between(readme, "| Id |", "### Long prompts").matchAll(
      /^\| `([\w-]+)` \| ([^|]+) \| ([^|]+) \|$/gm,
    ),
  ];
  const items = await Promise.all(
    rows.map(async ([, id, label, does]) => ({
      copies: does.startsWith("Copies"),
      html: `<li>${(await read(`../src/icons/${id}.svg`)).replace("<svg ", '<svg aria-hidden="true" ').trim()}<strong>${label}</strong><code>${id}</code></li>`,
    })),
  );
  const list = (copies) =>
    items
      .filter((item) => item.copies === copies)
      .map(({ html }) => html)
      .join("");
  return { filled: list(false), copied: list(true) };
}

async function parts() {
  const readme = await read("../README.md");
  const setup = await setups(readme);
  const { filled, copied } = await services(readme);
  // Without the names of services, so that the setting decides the buttons.
  const plain = written.hero.replace(" claude cursor", "");
  const looks = await Promise.all(
    Object.entries(layouts).map(
      async ([name, setting]) =>
        `<div class="layout" data-layout="${name}">${await render(plain, optionsOf(setting))}</div>`,
    ),
  );
  return {
    "hero-written": escapeHtml(written.hero).replace(
      /(open claude cursor)/,
      "<b>$1</b>",
    ),
    "hero-block": await render(written.hero),
    "editor-written": escapeHtml(written.editor),
    "editor-block": await render(written.editor),
    "services-filled": filled,
    "services-copied": copied,
    "setup-docusaurus": setup.Docusaurus,
    "setup-starlight": setup["Astro and Starlight"],
    "setup-fumadocs": setup.Fumadocs,
    "setup-nextra": setup.Nextra,
    "setup-rspress": setup.Rspress,
    "setup-unified": setup["Any unified pipeline"],
    "look-blocks": looks.join(""),
    "look-themes": themes
      .map(
        (name) =>
          `<div data-theme="${name}">${snippet(`@import "remark-prompt/themes/${name}.css";`, "Copy the theme setting")}</div>`,
      )
      .join(""),
    "look-layouts": Object.entries(layouts)
      .map(
        ([name, setting]) =>
          `<div data-layout="${name}">${snippet(setting, "Copy the button setting")}</div>`,
      )
      .join(""),
    "look-css": `<style>${(
      await Promise.all(
        themes.map(async (name) =>
          (await read(`../dist/themes/${name}.css`)).replace(
            ":where(:root)",
            `#look:has([value="${name}"]:checked) .remark-prompt`,
          ),
        ),
      )
    ).join("\n")}</style>`,
    "assistant-block": await render(await read("../demo/setup-prompt.md")),
  };
}

export async function buildLanding() {
  const values = await parts();
  await build({
    root: folder("../demo/"),
    configFile: false,
    logLevel: "warn",
    resolve: { alias: { "remark-prompt": folder("../dist/") } },
    build: {
      outDir: folder("../demo-dist/"),
      emptyOutDir: true,
      rollupOptions: {
        input: [folder("../demo/index.html"), folder("../demo/404.html")],
      },
    },
    plugins: [
      {
        name: "landing-parts",
        transformIndexHtml: {
          order: "pre",
          handler: (html) =>
            html.replace(/<!-- ([\w-]+) -->/g, (_, name) => {
              if (!(name in values)) throw new Error(`No part "${name}"`);
              return values[name];
            }),
        },
      },
    ],
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildLanding();
