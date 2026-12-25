import { existsSync, readdirSync, readFileSync } from "node:fs";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { expect, it } from "vitest";
import remarkPrompt from "../src/index.js";

const file = (path: string) => new URL(`../${path}`, import.meta.url);
const readme = readFileSync(file("README.md"), "utf8").replaceAll("\r\n", "\n");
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
      const page = link.slice(`${site}/docs/`.length);
      expect(page, link).toMatch(/^$|\/$/);
      const name = page.slice(0, -1) || "index";
      expect(existsSync(file(`site/content/${name}.mdx`)), link).toBe(true);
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

it("uses every picture we keep", () => {
  for (const image of readdirSync(file("docs/images/")))
    expect(links).toContain(`${images}docs/images/${image}`);
});
