import { describe, expect, it } from "vitest";
import type { Labels, RemarkPromptOptions } from "../src/index.js";
import zhCN from "../src/labels/zh-CN.js";
import { remarkHtml, satteriHtml } from "./helpers.js";

const markdown = `\`\`\`prompt chatgpt gemini menu claude kimi\n${"第一行\n\n".repeat(20)}\n\`\`\`\n`;
// Names of assistants stay as they are.
const latin = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/ChatGPT|Gemini|Claude|Kimi/g, "")
    .match(/[a-z]{2,}/gi);

describe("the Chinese texts", () => {
  it.each<
    [string, (markdown: string, options: RemarkPromptOptions) => unknown]
  >([
    ["remark", remarkHtml],
    ["Sätteri", satteriHtml],
  ])("leave nothing in English with %s", async (_, render) => {
    const html = String(await render(markdown, { labels: zhCN }));
    expect(latin(html)).toBeNull();
    for (const text of ["复制", "展开全部", "收起", "在 ChatGPT 中打开"])
      expect(html).toContain(text);
    const read = [
      ...html.matchAll(/(?:aria-label|title|data-copied-message)="([^"]*)"/g),
    ].map(([, value]) => ` ${value} `);
    expect(read.length).toBeGreaterThan(5);
    expect(latin(read.join(""))).toBeNull();
  });

  it("name the assistant wherever the English ones do", () => {
    for (const name of ["open", "copyAndOpen", "pasteInto"] as const)
      expect(zhCN[name].split("{service}")).toHaveLength(2);
  });

  it("can be changed one by one", () => {
    const labels: Partial<Labels> = { ...zhCN, copy: "拷贝" };
    const html = satteriHtml(markdown, { labels });
    expect(html).toContain("拷贝");
    expect(html).toContain("展开全部");
  });
});
