import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classes } from "../src/core/contract.js";
import type { RemarkPromptOptions } from "../src/index.js";
import { pretty, remarkHtml, satteriHtml } from "./helpers.js";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const client = readFileSync(
  new URL("../src/client.ts", import.meta.url),
  "utf8",
);

const themeFolder = new URL("../src/themes/", import.meta.url);
const themes = Object.fromEntries(
  readdirSync(themeFolder).map((file) => [
    file.replace(".css", ""),
    readFileSync(new URL(file, themeFolder), "utf8"),
  ]),
);
const variables = (text: string) =>
  [...new Set(text.match(/--remark-prompt-[\w-]+/g))].sort();

const cases = {
  fence: ["```prompt", "Add a dark mode toggle.", "```", ""].join("\n"),
  "fence-options": [
    '```prompt open title="Add tabs" claude cursor',
    "Add tabs to <PROJECT_NAME>.",
    "",
    "- Run `npm run build`",
    "```",
    "",
  ].join("\n"),
  directive: [
    ':::prompt{title="Refactor" open chatgpt}',
    "Split **utils.ts** into modules.",
    ":::",
    "",
  ].join("\n"),
};

// The three service controls: a form with extra fields, an anchor, and a
// copy-and-open button.
const serviceOptions: RemarkPromptOptions = {
  customServices: {
    form: { label: "Form", url: "https://form.test/c?m=a&q={prompt}&t=1&t=2" },
    link: { label: "Link", url: "https://link.test/#prompt={prompt}" },
  },
};
const withOptions: Record<string, RemarkPromptOptions> = {
  "service-kinds": serviceOptions,
  menu: {
    buttons: [
      "copy",
      "claude",
      { menu: ["chatgpt", "gemini", "grok", "cursor"] },
    ],
    icons: { claude: "/claude.svg" },
  },
};
const allCases: Record<string, string> = {
  ...cases,
  menu: "```prompt\nPlan it.\n```\n",
  "service-kinds": [
    "```prompt form link gemini",
    "Plan & ship #1.",
    "```",
    "",
  ].join("\n"),
};

describe("HTML contract", () => {
  for (const [name, markdown] of Object.entries(allCases)) {
    it(`remark output for ${name} is pinned`, async () => {
      await expect(
        pretty(await remarkHtml(markdown, withOptions[name])),
      ).toMatchFileSnapshot(`__snapshots__/remark-${name}.html`);
    });

    it(`Sätteri output for ${name} is pinned`, async () => {
      await expect(
        pretty(satteriHtml(markdown, withOptions[name])),
      ).toMatchFileSnapshot(`__snapshots__/satteri-${name}.html`);
    });
  }

  it("emits only contract classes", async () => {
    const html = await remarkHtml(cases["fence-options"]);
    const used = new Set(
      [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) =>
        (m[1] ?? "").split(" "),
      ),
    );
    const known = new Set(Object.values(classes));
    for (const name of used)
      if (name.startsWith("remark-prompt"))
        expect(known.has(name as never), name).toBe(true);
  });
});

describe("stylesheet", () => {
  for (const [key, name] of Object.entries(classes)) {
    it(`styles .${name} (${key})`, () => {
      expect(css).toContain(`.${name}`);
    });
  }

  it("styles no class outside the contract", () => {
    const known = new Set<string>(Object.values(classes));
    for (const [, name] of css.matchAll(/\.(remark-prompt[\w-]*)/g))
      expect(known.has(name as string), name).toBe(true);
  });

  it("documents every variable it reads, and no other", () => {
    expect(variables(css).length).toBeGreaterThan(0);
    expect(variables(readme)).toEqual(variables(css));
  });
});

describe("themes", () => {
  it("are the four in the README", () => {
    expect(Object.keys(themes).sort()).toEqual([
      "card",
      "line",
      "minimal",
      "terminal",
    ]);
    for (const name of Object.keys(themes))
      expect(readme).toContain(`remark-prompt/themes/${name}.css`);
  });

  for (const [name, theme] of Object.entries(themes)) {
    it(`${name} only sets variables, where any setting of the site wins`, () => {
      const rules = theme.replace(/\/\*.*?\*\//gs, "").trim();
      const [, body] = rules.match(/^:where\(:root\) \{([^{}]*)\}$/) ?? [];
      const set = (body ?? "")
        .split(";")
        .map((declaration) => declaration.split(":")[0]?.trim())
        .filter(Boolean);
      expect(set.length).toBeGreaterThan(0);
      for (const variable of set) expect(variables(css)).toContain(variable);
    });
  }
});

describe("client", () => {
  it("takes selectors from the contract, not string literals", () => {
    expect(client).not.toMatch(/["'`]\.?remark-prompt/);
    expect(client).not.toMatch(/["'`]data-/);
  });
});
