import { compile } from "@mdx-js/mdx";
import { describe, expect, it } from "vitest";
import remarkPrompt, { type RemarkPromptOptions } from "../src/index.js";
import { prompts, remarkHtml, satteriHtml } from "./helpers.js";

const fence = (prompt = "Hello **you**") => `\`\`\`prompt\n${prompt}\n\`\`\`\n`;
const long = Array.from({ length: 30 }, (_, i) => `- Item ${i}`).join("\n");

/** The switch's views in order, with `*` on the checked one. */
const switchOf = (html: string) =>
  (html.match(/<input type="radio"[^>]*>/g) ?? []).map(
    (tag) =>
      `${tag.match(/value="(\w+)"/)?.[1]}${/ checked\b/.test(tag) ? "*" : ""}`,
  );
/** The views in the page, in order. */
const content = (html: string) =>
  [...html.matchAll(/<div class="remark-prompt-(preview|source)\b/g)].map(
    ([, view]) => view,
  );
const failed = (html: string) =>
  html.match(/data-failed-message="([^"]*)"/)?.[1]?.replace("&#x27;", "'");

describe.each([
  // The page may go through React, so the client script checks it instead.
  ["remark", "", remarkHtml],
  [
    "Sätteri",
    "*",
    async (markdown: string, options?: RemarkPromptOptions) =>
      satteriHtml(markdown, options),
  ],
])("layout through %s", (_, checked, render) => {
  it("changes nothing when set to the defaults", async () => {
    expect(
      await render(fence(long), {
        views: ["prompt", "raw"],
        buttonsPosition: "top",
      }),
    ).toBe(await render(fence(long)));
  });

  it("puts the listed views in order, and opens the first", async () => {
    const at = (views?: RemarkPromptOptions["views"]) =>
      render(fence(), { views });
    const both = await at();
    expect(switchOf(both)).toEqual([`preview${checked}`, "markdown"]);
    expect(content(both)).toEqual(["preview", "source"]);
    const rawFirst = await at(["raw", "prompt"]);
    expect(switchOf(rawFirst)).toEqual([`markdown${checked}`, "preview"]);
    expect(content(rawFirst)).toEqual(["source", "preview"]);
  });

  it("shows one view without a switch or the other view", async () => {
    for (const [view, expected] of [
      ["prompt", "preview"],
      ["raw", "source"],
    ] as const) {
      const html = await render(fence(), { views: [view] });
      expect(content(html)).toEqual([expected]);
      expect(html).not.toMatch(/remark-prompt-views?\b|type="radio"/);
      expect(prompts(html)).toEqual(["Hello **you**"]);
    }
  });

  it("shortens a long prompt in whichever view there is", async () => {
    const paragraph = "word ".repeat(600).trim();
    const button = async (prompt: string, view: "prompt" | "raw") =>
      (await render(fence(prompt), { views: [view] })).includes(
        "remark-prompt-more",
      );
    expect(await button(long, "prompt")).toBe(true);
    expect(await button(long, "raw")).toBe(true);
    expect(await button(paragraph, "prompt")).toBe(true);
    // Raw doesn't wrap it, so there it is one line.
    expect(await button(paragraph, "raw")).toBe(false);
  });

  it("marks buttons below the prompt", async () => {
    const top = await render(fence());
    const bottom = await render(fence(), { buttonsPosition: "bottom" });
    expect(bottom).toContain('data-buttons="bottom"');
    expect(bottom.replace(' data-buttons="bottom"', "")).toBe(top);
  });

  it("names the Raw view after a failed copy only if there is a switch", async () => {
    const at = async (options: RemarkPromptOptions) =>
      failed(await render(fence(), options));
    expect(await at({ views: ["raw", "prompt"] })).toContain("Raw view");
    for (const view of ["prompt", "raw"] as const) {
      expect(await at({ views: [view] })).toBe(
        "Couldn't copy the prompt. Open it and copy the text.",
      );
      expect(await at({ views: [view], labels: { copyFailed: "Non." } })).toBe(
        "Non.",
      );
    }
  });

  it.each([
    [{ views: [] }, /views: list "prompt", "raw", or both/],
    [{ views: "raw" }, /views: list "prompt", "raw", or both/],
    [{ views: ["raw", "raw"] }, /views: "raw" is listed twice/],
    [{ views: ["markdown"] }, /views: unknown view "markdown"/],
    [{ buttonsPosition: "left" }, /buttonsPosition: use "top" or "bottom"/],
  ])("refuses %j", async (options, message) => {
    await expect(
      (async () => render(fence(), options as RemarkPromptOptions))(),
    ).rejects.toThrow(message);
  });
});

it("starts on Raw in MDX without fixing the choice in React", async () => {
  const js = String(
    await compile(
      { value: fence(), path: "page.mdx" },
      { remarkPlugins: [[remarkPrompt, { views: ["raw", "prompt"] }]] },
    ),
  );
  expect(js.match(/defaultChecked: true/g)).toHaveLength(1);
  expect(js).toMatch(
    /value: "markdown",\s*defaultChecked: true|defaultChecked: true[^}]*value: "markdown"|value: "markdown"[^}]*defaultChecked: true/,
  );
});
