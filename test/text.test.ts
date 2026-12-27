import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import type { Root } from "mdast";
import remarkDirective from "remark-directive";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import remarkPrompt, { type RemarkPromptOptions } from "../src/index.js";
import { remarkHtml, satteriHtml } from "./helpers.js";

// The writer in remark-stringify, from the copy that mdast-util-gfm installs.
const { resolve } = createRequire(
  createRequire(import.meta.url).resolve("mdast-util-gfm"),
);
const { toMarkdown } = await import(
  pathToFileURL(resolve("mdast-util-to-markdown")).href
);

/** What Fumadocs 16 does to give assistants a page as Markdown. */
const rewritten = async (markdown: string, path?: string) => {
  const processor = unified()
    .use(remarkParse)
    .use(remarkDirective)
    .use(remarkPrompt)
    .use(function () {
      this.compiler = (tree) =>
        toMarkdown(tree as Root, {
          extensions: this.data("toMarkdownExtensions" as never) ?? [],
        });
    });
  return String(await processor.process({ value: markdown, path }));
};

describe("a page written back as Markdown", () => {
  for (const [name, markdown] of Object.entries({
    fence:
      '```prompt title="Add tabs" open claude\nAdd <TABS> to {page}.\n\n- One  \n* Two\n```\n',
    "fence with code in it":
      '````prompt title="Fix"\nRun this:\n\n```sh\nnpm test\n```\n````\n',
    directive: ':::prompt[Add tabs]{claude open="true"}\nAdd **tabs**.\n:::\n',
    "prompt in a list": "* Step one:\n\n  ```prompt\n  Do it.\n  ```\n",
  }))
    for (const path of ["page.md", "page.mdx"])
      it(`keeps a ${name} in ${path}`, async () => {
        expect(await rewritten(`Before.\n\n${markdown}\nAfter.\n`, path)).toBe(
          `Before.\n\n${markdown}\nAfter.\n`,
        );
      });
});

const ignored = /<(\w+)(?=[^>]*\sdata-mdast="ignore")[^>]*>/;

/** The HTML that tools turning pages into Markdown read. */
const kept = (html: string) => {
  let left = html;
  for (let start = ignored.exec(left); start; start = ignored.exec(left)) {
    const tags = new RegExp(`<(/?)${start[1]}\\b[^>]*>`, "g");
    tags.lastIndex = start.index;
    let depth = 0;
    for (let tag = tags.exec(left); tag; tag = tags.exec(left)) {
      depth += tag[1] ? -1 : 1;
      if (depth) continue;
      left = left.slice(0, start.index) + left.slice(tags.lastIndex);
      break;
    }
  }
  return left;
};
const words = (html: string) =>
  kept(html)
    .replace(/<[^>]*>/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

// starlight-llms-txt and others leave out what is marked data-mdast="ignore".
for (const [name, render] of Object.entries({
  remark: remarkHtml,
  satteri: async (markdown: string, options?: RemarkPromptOptions) =>
    satteriHtml(markdown, options),
}))
  describe(`${name}: a page's HTML turned into Markdown`, () => {
    const long = Array.from({ length: 30 }, (_, i) => `Line ${i}.`);
    it("has the title and the prompt once, as a code block", async () => {
      const html = await render(
        `\`\`\`prompt title="Add tabs" claude menu cursor gemini\n${long.join("\n")}\n\`\`\`\n`,
      );
      expect(html).toContain("remark-prompt-more");
      expect(words(html)).toEqual(["Add tabs", ...long]);
      expect(kept(html)).toContain('<code class="language-markdown">');
      expect(kept(html)).not.toMatch(/<(input|button|form)\b/);
    });

    it("has the prompt with only one view", async () => {
      for (const view of ["prompt", "raw"] as const)
        expect(
          words(
            await render('```prompt title="Tabs"\nAdd tabs.\n```\n', {
              views: [view],
            }),
          ),
          view,
        ).toEqual(["Tabs", "Add tabs."]);
    });
  });
