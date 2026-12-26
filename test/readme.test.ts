import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { expect, it } from "vitest";
import remarkPrompt from "../src/index.js";

const file = (path: string) => new URL(`../${path}`, import.meta.url);
const read = (path: string) =>
  readFileSync(file(path), "utf8").replaceAll("\r\n", "\n");
const readme = read("README.md");
const site = "https://remark-prompt.sohab.dev";
const repository = "https://github.com/ITZSHOAIB/remark-prompt";
const images =
  "https://raw.githubusercontent.com/ITZSHOAIB/remark-prompt/main/";
const links = [...readme.matchAll(/\]\(([^)]+)\)/g)].map(([, to]) => `${to}`);

it("is short", () => {
  expect(readme.trim().split("\n").length).toBeLessThanOrEqual(80);
});

// npm shows it too, where a relative address leads nowhere.
it("links only to full addresses, and to pages that exist", () => {
  expect(links.length).toBeGreaterThan(8);
  for (const link of links) {
    expect(link).toMatch(/^https:\/\//);
    if (link.startsWith(`${site}/docs/`)) {
      const [page = "", section] = link
        .slice(`${site}/docs/`.length)
        .split("#");
      expect(page, link).toMatch(/^$|\/$/);
      const path = file(`site/content/${page.slice(0, -1) || "index"}.mdx`);
      expect(existsSync(path), link).toBe(true);
      if (section)
        expect(
          readFileSync(path, "utf8").toLowerCase().replaceAll(" ", "-"),
          link,
        ).toMatch(new RegExp(`^#+-${section}$`, "m"));
    }
    for (const start of [images, `${repository}/blob/main/`])
      if (link.startsWith(start))
        expect(existsSync(file(link.slice(start.length))), link).toBe(true);
  }
});

it("links to the setup of every framework", () => {
  for (const page of readdirSync(file("site/content/setup/")))
    expect(links).toContain(`${site}/docs/setup/${page.replace(".mdx", "/")}`);
});

it("has an example that makes a prompt, without a warning", async () => {
  const [, example = ""] = readme.match(/^````md\n(.*?)\n````$/ms) ?? [];
  const page = await unified()
    .use(remarkParse)
    .use(remarkPrompt)
    .use(remarkRehype)
    .use(rehypeStringify)
    .process(example);
  expect(String(page)).toContain('class="remark-prompt"');
  expect(page.messages).toEqual([]);
});

it("has no example that reads like a setting of the page it's on", () => {
  const pages = readdirSync(file("site/content/"), { recursive: true })
    .map(String)
    .filter((name) => name.endsWith(".mdx"))
    .map((name) => `site/content/${name}`);
  for (const path of ["README.md", "fixtures/landing.mjs", ...pages])
    expect(read(path), path).not.toMatch(/dark mode/i);
});

it("gives a coding agent the same setup prompt everywhere", () => {
  const prompt = read("demo/setup-prompt.md").trim();
  const [, body = ""] = prompt.match(/^```prompt .+?\n(.+)\n```$/s) ?? [];
  expect(body).toContain(`${site}/llms.txt`);
  expect(existsSync(file("site/app/llms.txt/"))).toBe(true);
  expect(readme).toContain(`\n\`\`\`text\n${body}\n\`\`\`\n`);
  expect(read("site/content/quick-start.mdx")).toContain(`\n${prompt}\n`);
});

it("has a small demo that plays once", () => {
  const demo = "docs/images/demo.gif";
  expect(statSync(file(demo)).size).toBeLessThan(1_000_000);
  // The block that makes a GIF repeat.
  expect(readFileSync(file(demo)).includes("NETSCAPE2.0")).toBe(false);
});

it("is in the directories that look for keywords", () => {
  const { keywords } = JSON.parse(read("package.json"));
  // Astro's directory lists packages with one of the first two.
  for (const keyword of [
    "astro-integration",
    "withastro",
    "remark-prompt",
    "ai-prompts",
  ])
    expect(keywords).toContain(keyword);
  const { folders } = JSON.parse(read("context7.json"));
  expect(folders).toEqual(["site/content"]);
  expect(existsSync(file(folders[0]))).toBe(true);
});

it("uses every picture we keep", () => {
  for (const image of readdirSync(file("docs/images/")))
    expect(links).toContain(`${images}docs/images/${image}`);
});
