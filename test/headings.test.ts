import { describe, expect, it } from "vitest";
import { prompts, remarkHtml, satteriHtml } from "./helpers.js";

const prompt = [
  "# Write a post",
  "",
  "## Rules for `code`",
  "",
  "> ### Tone",
  "",
  "Steps",
  "---",
  "",
  "Keep my words.",
].join("\n");
const page = `## Before\n\n\`\`\`prompt\n${prompt}\n\`\`\`\n\n## Steps\n`;

// Astro and rehype-slug give every <h1> to <h6> an id and list it as a heading
// of the page, wherever it is.
describe.each([
  ["remark", remarkHtml],
  ["satteri", async (markdown: string) => satteriHtml(markdown)],
])("headings in a prompt, with %s", (_, toHtml) => {
  it("aren't headings of the page", async () => {
    const html = await toHtml(page);
    expect(html.match(/<h[1-6]\b.*?<\/h[1-6]>/gs)).toEqual([
      "<h2>Before</h2>",
      "<h2>Steps</h2>",
    ]);
  });

  it("are still headings to screen readers, at their own level", async () => {
    const html = await toHtml(page);
    const headings = [
      ...html.matchAll(/<div role="heading" aria-level="(\d)">(.*?)<\/div>/gs),
    ].map(([, level, content]) => [level, content]);
    expect(headings).toEqual([
      ["1", "Write a post"],
      ["2", "Rules for <code>code</code>"],
      ["3", "Tone"],
      ["2", "Steps"],
    ]);
  });

  it("are copied as they were written", async () => {
    expect(prompts(await toHtml(page))).toEqual([prompt]);
  });
});

it("keeps the title of a prompt's footnotes out too", async () => {
  const html = await remarkHtml("```prompt\nPlan.[^1]\n\n[^1]: Short.\n```\n");
  expect(html).not.toMatch(/<h[1-6]\b/);
  expect(html).toMatch(/<div class="sr-only" role="heading" aria-level="2"/);
});
