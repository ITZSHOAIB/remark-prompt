import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RemarkPromptOptions } from "../src/index.js";
import { remarkHtml, satteriHtml } from "./helpers.js";

const print = vi.fn<(message: string) => void>();
const printed = () => print.mock.calls.map(([message]) => message);
beforeEach(() => {
  print.mockReset();
  vi.spyOn(console, "warn").mockImplementation(print);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const long = Array.from({ length: 30 }, (_, i) => `- Item ${i}`).join("\n");
const fence = (meta: string, body = long) =>
  `\`\`\`prompt ${meta}\n${body}\n\`\`\`\n`;
const directive = (meta: string, body = long) =>
  `:::prompt{${meta}}\n${body}\n:::\n`;

const root = (html: string) =>
  html.match(/<div class="remark-prompt[ "][^>]*>/)?.[0] ?? "";
const rootClass = (html: string) => root(html).match(/class="([^"]*)"/)?.[1];
/** Copy, services and the menu, in order. */
const buttons = (html: string) =>
  [
    ...html.matchAll(
      /class="remark-prompt-(copy|menu)"|data-service="([\w-]+)"/g,
    ),
  ].map(([, own, service]) => own ?? service);
const failed = (html: string) =>
  html.match(/data-failed-message="([^"]*)"/)?.[1];

const processors = {
  remark: remarkHtml,
  Sätteri: async (markdown: string, options?: RemarkPromptOptions) =>
    satteriHtml(markdown, options),
};
const cases = Object.entries(processors).flatMap(([processor, render]) => [
  { name: `a fence through ${processor}`, write: fence, render },
  { name: `a directive through ${processor}`, write: directive, render },
]);

describe.each(cases)("settings of $name", ({ write, render }) => {
  it.each<[string, RemarkPromptOptions]>([
    ["views=raw,prompt", { views: ["raw", "prompt"] }],
    ["views=raw", { views: ["raw"] }],
    ['views="prompt"', { views: ["prompt"] }],
    ["buttonsPosition=bottom", { buttonsPosition: "bottom" }],
    ["excerpt=8", { excerpt: 8 }],
    ["excerpt=false", { excerpt: false }],
    ["iconOnly", { iconOnly: true }],
    ["iconOnly=true", { iconOnly: true }],
  ])(
    "%s does what the site option does, for that prompt only",
    async (meta, options) => {
      const plain = await render(write(""));
      const both = await render(write(meta) + write(""));
      const second = both.lastIndexOf('<div class="remark-prompt"');
      const as = (html: string, id: number) =>
        html.trim().replaceAll("remark-prompt-0", `remark-prompt-${id}`);
      expect(both.slice(0, second).trim()).toBe(
        (await render(write(""), options)).trim(),
      );
      expect(both.slice(second).trim()).toBe(as(plain, 1));
      expect(as(plain, 0)).not.toBe(both.slice(0, second).trim());
      expect(printed()).toEqual([]);
    },
  );

  it("wins over the site's setting", async () => {
    const plain = await render(write(""));
    expect(
      await render(
        write("views=prompt,raw buttonsPosition=top excerpt=12 iconOnly=false"),
        {
          views: ["raw"],
          buttonsPosition: "bottom",
          excerpt: false,
          iconOnly: true,
        },
      ),
    ).toBe(plain);
  });

  it.each(["card", "line", "minimal", "terminal", "default"])(
    "marks a prompt with the %s theme",
    async (theme) => {
      const html = await render(write(`theme=${theme}`));
      expect(root(html)).toContain(`data-prompt-theme="${theme}"`);
      expect(html.replace(` data-prompt-theme="${theme}"`, "")).toBe(
        await render(write("")),
      );
    },
  );

  it("adds classes to the block", async () => {
    expect(rootClass(await render(write('class="promo wide"')))).toBe(
      "remark-prompt promo wide",
    );
    expect(rootClass(await render(write("class=promo")))).toBe(
      "remark-prompt promo",
    );
  });

  it("puts copy where it is named, once", async () => {
    const at = async (meta: string, options?: RemarkPromptOptions) =>
      buttons(await render(write(meta), options));
    expect(await at("claude copy")).toEqual(["claude", "copy"]);
    expect(await at("claude copy cursor")).toEqual([
      "claude",
      "copy",
      "cursor",
    ]);
    expect(await at("copy")).toEqual(["copy"]);
    expect(await at("copy claude", { buttons: ["cursor"] })).toEqual([
      "copy",
      "claude",
    ]);
    expect(await at("claude copy menu cursor")).toEqual([
      "claude",
      "copy",
      "menu",
      "cursor",
    ]);
    expect(printed()).toEqual([]);
  });

  it("names the Raw view after a failed copy only if that prompt has it", async () => {
    expect(failed(await render(write("views=prompt")))).not.toContain("Raw");
    expect(
      failed(await render(write("views=prompt,raw"), { views: ["raw"] })),
    ).toContain("Raw view");
    expect(
      failed(
        await render(write("views=raw"), { labels: { copyFailed: "Non." } }),
      ),
    ).toBe("Non.");
  });

  it.each([
    ["theme=crad", "theme=crad: use card, line, minimal, terminal or default."],
    ["theme", "theme=: use card, line, minimal, terminal or default."],
    ["views=rwa", 'views=rwa: unknown view "rwa".'],
    ["views=raw,raw", 'views=raw,raw: "raw" is listed twice.'],
    ["views", 'views=: list "prompt", "raw", or both.'],
    ["buttonsPosition=left", 'buttonsPosition=left: use "top" or "bottom".'],
    ["excerpt=0", "excerpt=0: use a whole number of lines, or false."],
    ["excerpt=1e3", "excerpt=1e3: use a whole number of lines, or false."],
    ["iconOnly=no", "iconOnly=no: use true or false."],
    ["claude menu copy cursor", "Copy can't go in the menu."],
  ])(
    "warns once about %s, and uses the site's setting",
    async (meta, message) => {
      const options: RemarkPromptOptions = { views: ["raw", "prompt"] };
      const html = await render(write(meta), options);
      expect(printed()).toHaveLength(1);
      expect(printed()[0]).toContain(message);
      expect(html).toBe(
        await render(
          write(meta.includes("menu") ? "claude menu cursor" : ""),
          options,
        ),
      );
    },
  );

  it("ignores what isn't ours", async () => {
    const plain = await render(write(""));
    expect(await render(write('data-theme=card Views=raw look="a"'))).toBe(
      plain,
    );
    expect(printed()).toEqual([]);
  });
});

it("reads settings after a title that looks like one", async () => {
  const html = await remarkHtml(
    fence("title=\"Use theme=card views=raw\" class='a b' open claude"),
  );
  expect(html).toContain(">Use theme=card views=raw</span></summary>");
  expect(root(html)).not.toContain("data-prompt-theme");
  expect(rootClass(html)).toBe("remark-prompt a b");
  expect(buttons(html)).toEqual(["copy", "claude"]);
});

it("takes the directive's own way to write a class", async () => {
  for (const render of Object.values(processors))
    expect(rootClass(await render(directive(".promo .wide")))).toBe(
      "remark-prompt promo wide",
    );
});

it.each(["theme", "views", "buttonsPosition", "excerpt", "iconOnly", "class"])(
  "keeps %s from being a service id",
  async (id) => {
    await expect(
      remarkHtml(fence(""), {
        customServices: { [id]: { label: "X", url: "https://x.test/" } },
      }),
    ).rejects.toThrow(/ids use/);
  },
);
