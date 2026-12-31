// Builds the start page and the 404 page from demo/ into demo-dist/. Every
// prompt block on them is made here by the built package, and the list of
// assistants comes from the docs, so they can't fall behind them.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { build } from "vite";
import { logos as inlineLogos } from "../dist/core/logos.js";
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
  hero: `\`\`\`prompt title="Send a welcome email" open claude cursor
Email new users when they sign up.

- Read the key from \`ACME_API_KEY\`
- Send it only once
\`\`\``,
  editor: `\`\`\`prompt title="Fix a failing test" open claude chatgpt
Find out why \`<TEST_NAME>\` fails, and fix the cause.

- Run it **on its own** first
- Don't change the test to make it pass
\`\`\``,
  anything: `\`\`\`prompt title="Rename a project" open claude
Rename <PROJECT_NAME> to {name}, and update every <title> tag.
\`\`\``,
  small: `\`\`\`prompt title="Fix the bug"
Find it, and fix the cause.
\`\`\``,
  assistant: `\`\`\`prompt title="Explain this error" open claude
Explain this error, and show me the smallest fix.
\`\`\``,
  typo: `# Quickstart

\`\`\`prompt open claude chatgtp
Hello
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

const snippet = (code, name = "Copy the code") =>
  `<div class="snippet"><pre tabindex="0"><code>${escapeHtml(code)}</code></pre><button type="button" class="copy needs-js" aria-label="${name}">Copy</button></div>`;

// All the JavaScript a reader's browser loads for the blocks, in kB.
async function scriptSize() {
  const { output } = await build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      minify: true,
      rollupOptions: { input: folder("../dist/client.js") },
    },
  });
  return (gzipSync(output[0].code).length / 1000).toFixed(1);
}

/** What the build says about a misspelled service. */
async function warning() {
  const { path, messages } = await unified()
    .use(remarkParse)
    .use(remarkPrompt)
    .use(remarkRehype)
    .use(rehypeStringify)
    .process({ path: "docs/quickstart.md", value: written.typo });
  const [{ line, reason }] = messages;
  return `${path}:${line}\n${escapeHtml(reason).replace("chatgtp", "<b>chatgtp</b>")}`;
}

async function services() {
  const reference = await read("../site/content/reference.mdx");
  const rows = [
    ...between(reference, "\n## Assistants\n", "\n## ").matchAll(
      /^\| `([\w-]+)` \| ([^|]+) \| ([^|]+) \|$/gm,
    ),
  ];
  const items = await Promise.all(
    rows.map(async ([, id, name, does]) => ({
      id,
      label: name.trim(),
      copies: does.startsWith("Copies"),
      icon: (inlineLogos[id] ?? (await read(`../src/icons/${id}.svg`)))
        .replace("<svg ", '<svg aria-hidden="true" ')
        .trim(),
    })),
  );
  // The logos are on the page twice, so the ids of their colors have to differ.
  const list = (copies) =>
    items
      .filter((item) => item.copies === copies)
      .map(
        ({ id, label, icon }) =>
          `<li>${icon.replaceAll("lobe-icons-", "list-")}<strong>${label}</strong><code>${id}</code></li>`,
      )
      .join("");
  const logos = items
    .map(({ id, label, copies, icon }) => {
      // The block starts with this one.
      const caught = id === "claude";
      const does = copies
        ? `Copies the prompt, then opens ${label}.`
        : `Opens ${label} with the prompt filled in.`;
      return `<button type="button" value="${id}" aria-pressed="${caught}" data-does="${does}"${caught ? ' class="gone"' : ""}><i>${icon}</i>${label}</button>`;
    })
    .join("");
  return { filled: list(false), copied: list(true), logos };
}

async function parts() {
  const { filled, copied, logos } = await services();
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
    "services-logos": logos,
    "services-block": await render(written.assistant),
    "services-filled": filled,
    "services-copied": copied,
    "proof-anything": await render(written.anything),
    "proof-size": await scriptSize(),
    "proof-warning": await warning(),
    "proof-light": await render(written.small, { buttons: ["copy"] }),
    "proof-dark": await render(written.small, { buttons: ["copy"] }),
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
    "assistant-block": await render(await read("../demo/setup-prompt.md"), {
      excerpt: 8,
    }),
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
            Object.entries(values).reduce(
              (page, [name, value]) =>
                page.replace(`<!-- ${name} -->`, () => value),
              html,
            ),
        },
      },
    ],
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildLanding();
