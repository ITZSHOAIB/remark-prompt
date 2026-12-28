import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { layouts } from "./options.mjs";
import { groups } from "./pages.mjs";

const host = process.argv[2];
const directories = {
  docusaurus: "docusaurus/docs/",
  starlight: "starlight/src/content/docs/",
  fumadocs: "fumadocs/content/docs/",
};
const directory = directories[host];
if (!directory) throw new Error("Expected docusaurus, starlight, or fumadocs.");

const output = new URL(directory, import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

const pages = groups.flatMap((group) => group.pages);
const closing = `
---

Acme Mail is a made-up product, and these docs are a demo. The prompt blocks are built with [remark-prompt](https://github.com/ITZSHOAIB/remark-prompt).
`;

for (const name of [
  ...pages.map((page) => `${page}.md`),
  "markdown.md",
  "fences.mdx",
  "long.mdx",
  "settings.md",
  // Docusaurus and Fumadocs leave out which view is checked in `.md` files.
  ...Object.keys(layouts).map((layout) => `${layout}.md`),
]) {
  const isLayout = name !== "chinese.md" && name.replace(".md", "") in layouts;
  const file = isLayout ? "layout.md" : name;
  const source = await readFile(
    new URL(`content/${file}`, import.meta.url),
    "utf8",
  );
  let content = source
    // Git writes Windows line endings on Windows, which would end up in the prompts.
    .replaceAll("\r\n", "\n")
    .replace("{{LONG_PROMPT}}", "Repeat this sentence. ".repeat(700).trimEnd());
  if (pages.includes(name.replace(".md", ""))) content += closing;
  // The other two add the site's path to links themselves.
  if (host === "starlight")
    content = content.replaceAll("](/", "](/starlight/");
  await writeFile(new URL(name, output), content);
}

// Fumadocs has no setting for the sidebar or the folder of static files.
if (host === "fumadocs") {
  const items = groups.flatMap((group) => [
    `---${group.label}---`,
    ...group.pages,
  ]);
  await writeFile(
    new URL("meta.json", output),
    JSON.stringify({ pages: items }),
  );
  await mkdir(new URL("fumadocs/public/", import.meta.url), {
    recursive: true,
  });
  await copyFile(
    new URL("brand/logo.svg", import.meta.url),
    new URL("fumadocs/public/logo.svg", import.meta.url),
  );
}
