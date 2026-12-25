import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { attributes, classes } from "../src/core/contract.js";
import { createRegistry } from "../src/core/services.js";
import { settingNames } from "../src/core/settings.js";
import type { Labels, RemarkPromptOptions } from "../src/index.js";
import { services } from "../src/index.js";
import { remarkHtml } from "./helpers.js";

const read = (path: string) => {
  const url = new URL(`../${path}`, import.meta.url);
  return existsSync(url)
    ? readFileSync(url, "utf8").replaceAll("\r\n", "\n")
    : "";
};
const page = read("site/content/reference.mdx");
const css = read("src/styles.css");

/** The rows of the table under a heading, without its header. */
const table = (heading: string) => {
  const section = page.split(`\n## ${heading}\n`)[1]?.split("\n## ")[0] ?? "";
  return section
    .split("\n")
    .filter((line) => line.startsWith("| "))
    .slice(2)
    .map((line) =>
      line
        .split(/(?<!\\)\|/)
        .slice(1, -1)
        .map((cell) => cell.trim().replaceAll("\\|", "|")),
    );
};
/** What is inside the backticks, when a cell is only that. */
const code = (cell = "") => cell.match(/^`([^`]+)`$/)?.[1] ?? cell;
const names = (heading: string) =>
  table(heading).map(([name]) => code(name).split("=")[0]);
const sorted = (list: Iterable<string | undefined>) => [...list].sort();

/** The members of an interface, from its source. */
const members = (path: string, name: string) => {
  const body = read(path).match(
    new RegExp(`interface ${name}\\b[^{]*{\\n(.*?)\\n}`, "s"),
  )?.[1];
  return [...(body ?? "").matchAll(/^ {2}(\w+)\??:/gm)].map(([, key]) => key);
};

// Long, without a title, and with an assistant of each kind.
const prompt = (first = "") =>
  `\`\`\`prompt ${first}\n${"- An item\n".repeat(30)}\`\`\`\n`;
const everything = prompt("claude menu chatgpt gemini");

describe("the reference page", () => {
  it("lists every option, with its type, default and a link", () => {
    const options = members("src/core/transform.ts", "RemarkPromptOptions");
    expect(options.length).toBeGreaterThan(5);
    expect(sorted(names("Options"))).toEqual(sorted(options));
    for (const [name, type, , does] of table("Options")) {
      expect(type, name).toMatch(/^`.+`$/);
      expect(does, name).toMatch(/\]\((\/|#)/);
    }
  });

  it("gives each option the default it has", async () => {
    const plain = await remarkHtml(prompt());
    for (const [name, , cell] of table("Options")) {
      const value = new Function(`return ${code(cell)}`)();
      const html = await remarkHtml(prompt(), { [code(name)]: value });
      expect(html, name).toBe(plain);
    }
  });

  it("lists every word and setting of the first line", () => {
    // The ids that can't be used, because they mean something there.
    let taken = "";
    try {
      createRegistry({ open: { label: "Open", url: "https://open.test/" } });
    } catch (error) {
      taken = String(error).match(/one of (.*)\.$/)?.[1] ?? "";
    }
    expect(taken).toContain(settingNames.join(", "));
    // The other row is about the ids of assistants, which have their own table.
    const words = names("The first line").filter(
      (name) => !name?.includes(" "),
    );
    expect(sorted(words)).toEqual(sorted(taken.split(", ")));
  });

  it("lists every assistant, with its name and how it opens", () => {
    const rows = table("Assistants");
    expect(sorted(rows.map(([id]) => code(id)))).toEqual(
      sorted(Object.keys(services)),
    );
    for (const [cell, label, does] of rows) {
      const { url, ...service } = services[code(cell) as keyof typeof services];
      expect(label).toBe(service.label);
      expect(does, label).toMatch(url.includes("{prompt}") ? /^Opens/ : /^Cop/);
    }
  });

  it("lists every field of your own assistant", () => {
    expect(sorted(names("Your own assistants"))).toEqual(
      sorted(members("src/core/services.ts", "ServiceDefinition")),
    );
    const { maxLength } =
      createRegistry({ mine: { label: "Mine", url: "https://my.test/" } }).get(
        "mine",
      ) ?? {};
    const row = table("Your own assistants").find(
      ([name]) => code(name) === "maxLength",
    );
    expect(Number(code(row?.[1]))).toBe(maxLength);
  });

  it("lists every label, with its default text", async () => {
    const labels = Object.fromEntries(
      table("Labels").map(([name, text]) => [code(name), code(text)]),
    );
    expect(sorted(Object.keys(labels))).toEqual(
      sorted(members("src/core/render.ts", "Labels")),
    );
    const plain = await remarkHtml(everything);
    expect(await remarkHtml(everything, { labels })).toBe(plain);
    // Each one is in that prompt, so a wrong text would have shown.
    for (const name of Object.keys(labels) as (keyof Labels)[])
      expect(
        await remarkHtml(everything, { labels: { [name]: "Other" } }),
        name,
      ).not.toBe(plain);
    const oneView: RemarkPromptOptions = { views: ["prompt"] };
    const message = (await remarkHtml(everything, oneView)).match(
      /data-failed-message="([^"]*)"/,
    )?.[1];
    expect(message).toBeTruthy();
    expect(page).toContain(message?.replace(/&#x27;/g, "'"));
  });

  it("lists every CSS variable", () => {
    const variables = css.match(/--remark-prompt-[\w-]+/g) ?? [];
    expect(sorted(names("CSS variables"))).toEqual(sorted(new Set(variables)));
  });

  it("is right about the variables that do nothing by default", () => {
    const none = table("CSS variables")
      .filter(([, does]) => does?.includes("None by default"))
      .map(([name]) => code(name));
    const written = [
      ...css.matchAll(/var\((--remark-prompt-[\w-]+), (?:0px|none)\)/g),
    ].map(([, name]) => name);
    expect(sorted(none)).toEqual(sorted(new Set(written)));
  });

  it("lists every part, with its class", () => {
    const { tooltip, ...parts } = classes;
    expect(
      Object.fromEntries(
        table("Parts").map(([name, own]) => [code(name), code(own)]),
      ),
    ).toEqual({
      ...Object.fromEntries(
        Object.entries(parts).map(([name, own]) => [name, `.${own}`]),
      ),
      None: `.${tooltip}`,
    });
  });

  it("lists every data attribute", () => {
    const written = ["render.ts", "../client.ts", "../tooltip.ts"]
      .map((file) => read(`src/core/${file}`))
      .join("\n");
    const used = [
      ...Object.values(attributes),
      ...(`${written}\n${css}`.match(/\bdata-[a-z-]*[a-z]/g) ?? []),
      ...[...written.matchAll(/\b(data(?:[A-Z][a-z]+)+):/g)].map(([, name]) =>
        (name as string).replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`),
      ),
    ];
    expect(sorted(names("Data attributes"))).toEqual(sorted(new Set(used)));
  });
});
