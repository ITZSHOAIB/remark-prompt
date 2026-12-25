import { describe, expect, it } from "vitest";
import { classes as parts } from "../src/core/contract.js";
import type { RemarkPromptOptions } from "../src/index.js";
import { remarkHtml, satteriHtml } from "./helpers.js";

const long = Array.from({ length: 30 }, (_, i) => `- Item ${i}`).join("\n");
const markdown = `\`\`\`prompt class=mine\n${long}\n\`\`\`\n`;
const base: RemarkPromptOptions = {
  // A form, a link, a button that copies, and the menu.
  buttons: ["copy", "claude", "link", "gemini", { menu: ["cursor"] }],
  customServices: {
    link: { label: "Link", url: "https://link.test/#p={prompt}" },
  },
};
const names = Object.keys(parts).filter((name) => name !== "tooltip");
const every = Object.fromEntries(names.map((name) => [name, `x-${name} y`]));

/** The tags that have a class, as `tag.class.class`. */
const tagged = (html: string, name: string) =>
  [...html.matchAll(/<(\w+)[^>]*?class="([^"]*)"/g)]
    .filter(([, , value]) => value?.split(" ").includes(name))
    .map(([, tag, value]) => [tag, value?.replace(/ y\b/g, "")].join(" "));

describe.each([
  ["remark", remarkHtml],
  [
    "Sätteri",
    async (text: string, options?: RemarkPromptOptions) =>
      satteriHtml(text, options),
  ],
])("your own classes through %s", (_, render) => {
  it("go on every part, after ours", async () => {
    const html = await render(markdown, { ...base, classes: every });
    const at = (name: string) => tagged(html, `x-${name}`);
    for (const name of names) expect(at(name), name).not.toEqual([]);
    expect(at("root")).toEqual(["div remark-prompt x-root mine"]);
    expect(at("title")).toEqual(["summary remark-prompt-title x-title"]);
    expect(at("copy")).toEqual(["button remark-prompt-copy x-copy"]);
    // Not on the logos, which have a size of their own.
    expect(at("icon")).toHaveLength(4);
    expect(at("logos")).toEqual(["span remark-prompt-logos x-logos"]);
  });

  it("go on what the reader clicks", async () => {
    const html = await render(markdown, { ...base, classes: every });
    expect(tagged(html, "x-service")).toEqual([
      "button x-service",
      "a remark-prompt-service x-service",
      "button remark-prompt-service x-service",
      "button x-service",
    ]);
    expect(tagged(html, "x-more")).toEqual(["summary x-more"]);
    expect(tagged(html, "x-view")).toEqual([
      "label x-view x-viewPreview",
      "label x-view x-viewMarkdown",
    ]);
  });

  it("only add classes", async () => {
    const plain = await render(markdown, base);
    const html = await render(markdown, { ...base, classes: every });
    expect(
      html
        .replace(/ ?\b(x-\w+|y)\b(?=[^<>]*>)/g, "")
        .replaceAll(' class=""', ""),
    ).toBe(plain);
    expect(await render(markdown, { ...base, classes: {} })).toBe(plain);
  });

  it.each([
    [{ button: "a" }, /classes: unknown part "button". Parts: root, title/],
    [{ tooltip: "a" }, /classes: unknown part "tooltip"/],
    [{ copy: ["a"] }, /classes: "copy" needs a string/],
  ])("refuses %j", async (classes, message) => {
    await expect(
      (async () =>
        render(markdown, { classes } as unknown as RemarkPromptOptions))(),
    ).rejects.toThrow(message);
  });
});

it("lists the parts in TypeScript", () => {
  const options: RemarkPromptOptions = {
    classes: {
      copy: "btn",
      // @ts-expect-error: not a part.
      button: "btn",
    },
  };
  expect(options).toBeDefined();
});
