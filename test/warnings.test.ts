import rehypeStringify from "rehype-stringify";
import remarkDirective from "remark-directive";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import type { MdastPluginInstance } from "satteri";
import { markdownToHtml } from "satteri";
import { unified } from "unified";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import remarkPrompt, { type RemarkPromptOptions } from "../src/index.js";
import { satteriPrompt } from "../src/satteri.js";

const customServices = {
  kagi: { label: "Kagi", url: "https://kagi.com/assistant?q={prompt}" },
};
const presets =
  "chatgpt, claude, cursor, github-copilot, grok, copilot, gemini, mistral, perplexity, deepseek, doubao, kimi, qwen";
const unknown = (id: string, known = presets) =>
  `Unknown service "${id}". Known services: ${known}.`;

const fence = (meta: string) =>
  `# Page\n\n\`\`\`prompt ${meta}\nSecret text\n\`\`\`\n`;
const directive = (attributes: string) =>
  `# Page\n\n:::prompt{${attributes}}\nSecret text\n:::\n`;

const processRemark = (
  value: string,
  options?: RemarkPromptOptions,
  path?: string,
) =>
  unified()
    .use(remarkParse)
    .use(remarkDirective)
    .use(remarkPrompt, options)
    .use(remarkRehype)
    .use(rehypeStringify)
    .process({ value, path });

const processSatteri = (
  value: string,
  options?: RemarkPromptOptions,
  fileURL?: URL,
) =>
  markdownToHtml(value, {
    features: { directive: true },
    mdastPlugins: [satteriPrompt(options)],
    fileURL,
  });

const print = vi.fn<(message: string) => void>();
const printed = () => print.mock.calls.map(([message]) => message);

beforeEach(() => {
  print.mockReset();
  vi.spyOn(console, "warn").mockImplementation(print);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([
  ["remark", processRemark],
  ["Sätteri", processSatteri],
])("unknown services through %s", (_, process) => {
  it.each([
    ["fence", fence],
    ["directive", directive],
  ])("warns once per unknown id in a %s", async (_, write) => {
    await process(write("cursro claude"));
    expect(printed()).toHaveLength(1);
    expect(printed()[0]).toContain(unknown("cursro"));
  });

  it("warns once when a prompt repeats an id, and once for each different id", async () => {
    await process(fence("cursro cluade cursro"));
    expect(printed()).toHaveLength(2);
    expect(printed()[0]).toContain('"cursro"');
    expect(printed()[1]).toContain('"cluade"');
  });

  it("warns again for another prompt", async () => {
    await process(fence("cursro") + fence("cursro"));
    expect(printed()).toHaveLength(2);
  });

  it("lists custom services as known", async () => {
    await process(fence("cursro"), { customServices });
    expect(printed()[0]).toContain(unknown("cursro", `${presets}, kagi`));
  });

  it("stays silent for anything that isn't a mistyped id", async () => {
    for (const markdown of [
      fence(""),
      fence('claude kagi open title="Not a service"'),
      fence("title open"),
      fence("{1,3} key=value"),
      directive("claude kagi open title=T"),
      directive('.wide #intro data-x="1" claude="yes"'),
    ])
      await process(markdown, { customServices });
    expect(printed()).toEqual([]);
  });

  it("never prints the prompt text", async () => {
    await process(fence("cursro"));
    await process(directive("cursro"));
    expect(printed()).toHaveLength(2);
    expect(printed().join()).not.toContain("Secret");
  });
});

describe("where the warning points", () => {
  it("gives remark the position, and prints the file, line and column", async () => {
    for (const write of [fence, directive]) {
      print.mockReset();
      const file = await processRemark(write("cursro"), {}, "docs/page.md");
      expect(file.messages).toHaveLength(1);
      expect(file.messages[0]).toMatchObject({
        reason: unknown("cursro"),
        line: 3,
        column: 1,
        fatal: false,
      });
      expect(printed()).toEqual([
        `[remark-prompt] docs/page.md:3:1 ${unknown("cursro")}`,
      ]);
    }
  });

  it("prints only the file for Sätteri, whose lines may skip the frontmatter", () => {
    processSatteri(fence("cursro"), {}, new URL("file:///docs/page.md"));
    expect(printed()).toEqual([
      `[remark-prompt] file:///docs/page.md ${unknown("cursro")}`,
    ]);
  });

  it("reports the node to Sätteri as a warning", () => {
    const entry = satteriPrompt();
    const plugin = (
      typeof entry === "function" ? entry() : entry
    ) as MdastPluginInstance;
    const report = vi.fn();
    const node = { type: "code", lang: "prompt", meta: "cursro", value: "Hi" };
    (plugin.code as (node: unknown, ctx: unknown) => unknown)(node, { report });
    expect(report).toHaveBeenCalledExactlyOnceWith({
      message: unknown("cursro"),
      node,
      severity: "warning",
    });
  });

  it("still prints without a file path", async () => {
    await processRemark(fence("cursro"));
    processSatteri(fence("cursro"));
    expect(printed()).toEqual([
      `[remark-prompt] 3:1 ${unknown("cursro")}`,
      `[remark-prompt] ${unknown("cursro")}`,
    ]);
  });
});
