import { describe, expect, it } from "vitest";
import type { RemarkPromptOptions } from "../src/index.js";
import { remarkHtml, satteriHtml } from "./helpers.js";

const fence = (prompt: string, meta = "") =>
  `\`\`\`\`prompt ${meta}\n${prompt}\n\`\`\`\`\n`;
const list = (count: number) =>
  Array.from({ length: count }, (_, i) => `- Item ${i}`).join("\n");
const words = (length: number) => "word ".repeat(length / 5).trim();
const code = (rows: number) => `\`\`\`js\n${"run();\n".repeat(rows)}\`\`\`\n`;

/** Which views are shortened, and on which screens. */
const shortened = (html: string) =>
  [
    ...html.matchAll(
      /<div class="remark-prompt-(preview|source) remark-prompt-long"([^>]*)>/g,
    ),
  ].map(([, view, rest]) =>
    rest?.includes("data-narrow") ? `${view} on phones` : view,
  );

describe.each([
  ["remark", remarkHtml],
  [
    "Sätteri",
    async (markdown: string, options?: RemarkPromptOptions) =>
      satteriHtml(markdown, options),
  ],
])("long prompts through %s", (_, render) => {
  it.each<[string, string, string[]]>([
    ["a short prompt", "Hello", []],
    ["17 lines, 5 of them hidden", list(17), []],
    ["18 lines", list(18), ["preview"]],
    ["30 lines", list(30), ["preview", "source"]],
    // Raw doesn't wrap it, so there it is one line.
    ["one long paragraph", words(3000), ["preview"]],
    ["a paragraph that is long on a phone", words(1200), ["preview on phones"]],
    ["a long code block", code(26), ["preview", "source"]],
    ["a short code block", code(12), []],
    // Markdown joins these lines, but Raw doesn't.
    ["many lines in one paragraph", "word\n".repeat(30), ["source"]],
    ["the same with line breaks", "word  \n".repeat(30), ["preview", "source"]],
    [
      "a long table",
      `| a | b |\n| - | - |\n${"| 1 | 2 |\n".repeat(25)}`,
      ["preview", "source"],
    ],
    ["a long quote", `> ${words(3000)}`, ["preview"]],
  ])("decides for %s", async (_, prompt, expected) => {
    const html = await render(fence(prompt));
    expect(shortened(html)).toEqual(expected);
    expect(html.includes("remark-prompt-more")).toBe(expected.length > 0);
  });

  it("adds the button after both views, and keeps the full text", async () => {
    const html = await render(fence(list(30), "open"));
    expect(html).toMatch(
      /<details class="remark-prompt-more" data-mdast="ignore"><summary><span class="remark-prompt-show-all">Show all<\/span><span class="remark-prompt-show-less">Show less<\/span><\/summary><\/details><\/div><\/details>/,
    );
    expect(html).toContain('style="--_lines: 12"');
    expect(html.match(/Item 29/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("takes the number of lines, the texts, or `false`", async () => {
    const at = (excerpt: number | false, lines: number) =>
      render(fence(list(lines)), { excerpt });
    expect(shortened(await at(5, 10))).toEqual([]);
    expect(shortened(await at(5, 11))).toEqual(["preview"]);
    expect(await at(5, 11)).toContain("--_lines: 5");
    expect(await at(false, 100)).not.toMatch(/remark-prompt-(more|long)/);
    const labels = { showAll: "Tout afficher", showLess: "Réduire" };
    const html = await render(fence(list(30)), { labels });
    expect(html).toContain(">Tout afficher<");
    expect(html).toContain(">Réduire<");
  });

  it.each([0, -1, 2.5, Number.NaN, "12", true])(
    "refuses `excerpt: %s`",
    async (excerpt) => {
      await expect(
        (async () =>
          render(fence("Hello"), { excerpt } as RemarkPromptOptions))(),
      ).rejects.toThrow(/excerpt/);
    },
  );
});
