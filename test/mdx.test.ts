import { compile, evaluate } from "@mdx-js/mdx";
import remarkDirective from "remark-directive";
import { describe, expect, it } from "vitest";
import remarkPrompt from "../src/index.js";

const compileMdx = async (source: string) =>
  String(
    await compile(source, { remarkPlugins: [remarkDirective, remarkPrompt] }),
  );

describe("MDX", () => {
  it("compiles a fence whose prompt is invalid MDX", async () => {
    const js = await compileMdx(
      '<Note>JSX still works.</Note>\n\n```prompt title="Tabs"\nAdd tabs to <PROJECT_NAME>, see {pageUrl}.\n```\n',
    );
    expect(js).toContain(
      '"data-prompt": "Add tabs to <PROJECT_NAME>, see {pageUrl}."',
    );
  });

  it("compiles a directive whose prompt is valid MDX", async () => {
    const js = await compileMdx(
      ':::prompt{title="Short"}\nSummarize **this page**.\n:::\n',
    );
    expect(js).toContain('"data-prompt": "Summarize **this page**."');
  });

  it("starts on the rendered prompt without fixing the choice in React", async () => {
    const compiled = async (path: string) =>
      String(
        await compile(
          { value: "```prompt\nHi\n```\n", path },
          { remarkPlugins: [remarkPrompt] },
        ),
      );
    const mdx = await compiled("page.mdx");
    expect(mdx.match(/defaultChecked: true/g)).toHaveLength(1);
    expect(mdx).not.toMatch(/\bchecked:/);
    // Docusaurus lowercases it in `.md` files, and React then warns.
    expect(await compiled("page.md")).not.toMatch(/checked/i);
  });

  it("lets a theme replace content, but not the block's own elements", async () => {
    type Node = { type: unknown; props: Record<string, unknown> };
    const nodes: Node[] = [];
    const jsx = (type: unknown, props: Node["props"]) => {
      nodes.push({ type, props });
      return { type, props };
    };
    const tags =
      "a button code details div form input label li p pre summary ul".split(
        " ",
      );
    const { default: Page } = await evaluate(
      "```prompt gemini claude hash\n- [Docs](/docs)\n\n`x`\n```\n",
      {
        remarkPlugins: [
          [
            remarkPrompt,
            {
              customServices: {
                hash: { label: "Hash", url: "https://h.test/#p={prompt}" },
              },
            },
          ],
        ],
        Fragment: "fragment",
        jsx: jsx as never,
        jsxs: jsx as never,
      },
    );
    Page({
      components: Object.fromEntries(tags.map((tag) => [tag, `theme-${tag}`])),
    } as never);

    const types = (ours: boolean) =>
      new Set(
        nodes
          .filter(({ props }) => props["data-prompt"] === undefined)
          .map(({ type }) => String(type))
          .filter((type) => type.startsWith("theme-") !== ours),
      );
    expect([...types(true)].sort()).toEqual(
      "a button details div form input label span summary".split(" "),
    );
    expect([...types(false)].sort()).toEqual(
      ["a", "code", "li", "p", "pre", "ul"].map((tag) => `theme-${tag}`),
    );
  });

  // Why the docs lead with the fence: MDX parses `<NAME>` as JSX before any
  // plugin runs, so no plugin can rescue a directive that contains it.
  it("cannot compile a directive whose prompt is invalid MDX", async () => {
    await expect(
      compileMdx(":::prompt\nSummarize this page for <NAME>.\n:::\n"),
    ).rejects.toThrow(/Expected a closing tag for `<NAME>`/);
  });
});
