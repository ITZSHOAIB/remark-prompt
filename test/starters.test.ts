import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const url =
  "https://stackblitz.com/github/ITZSHOAIB/remark-prompt/tree/main/examples/";

// The page each starter opens on.
const pages = {
  docusaurus: "docs/index.md",
  fumadocs: "content/docs/index.mdx",
  starlight: "src/content/docs/index.md",
};

it("tests every starter", () => {
  expect(readdirSync(new URL("../examples", import.meta.url)).sort()).toEqual(
    Object.keys(pages),
  );
});

describe.each(Object.entries(pages))("the %s starter", (name, page) => {
  it("has a page with a few prompts to edit", () => {
    const prompts = read(`examples/${name}/${page}`).match(/^`{3,}prompt/gm);
    expect(prompts?.length).toBeGreaterThanOrEqual(3);
  });

  it("uses exact versions from npm, and nothing from this repo", () => {
    const { dependencies } = JSON.parse(read(`examples/${name}/package.json`));
    expect(dependencies).toHaveProperty("remark-prompt");
    for (const version of Object.values(dependencies))
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  // Next.js can't load Fumadocs on StackBlitz, so that one is copied instead.
  if (name !== "fumadocs")
    it("opens on that page from every link", () => {
      for (const file of [
        "README.md",
        "demo/index.html",
        `site/content/setup/${name}.mdx`,
      ]) {
        const [, link] = read(file).split(`${url}${name}?file=`);
        expect(link?.match(/^[^)"&]+/)?.[0], file).toBe(page);
      }
      expect(
        existsSync(new URL(`../examples/${name}/${page}`, import.meta.url)),
      ).toBe(true);
    });
});

it("links the command that copies the Fumadocs starter", () => {
  expect(read("site/content/setup/fumadocs.mdx")).toContain(
    "## See it running\n\nCopy a small Fumadocs site with this setup, and edit its prompts:\n\n```sh\nnpx giget@latest gh:ITZSHOAIB/remark-prompt/examples/fumadocs ",
  );
  for (const file of ["README.md", "demo/index.html"])
    expect(read(file)).toContain("/docs/setup/fumadocs/#see-it-running");
});
