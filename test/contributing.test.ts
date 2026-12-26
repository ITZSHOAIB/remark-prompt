import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = (path: string) => new URL(`../${path}`, import.meta.url);
const read = (path: string) =>
  existsSync(file(path))
    ? readFileSync(file(path), "utf8").replaceAll("\r\n", "\n")
    : "";
const { scripts, packageManager, engines } = JSON.parse(read("package.json"));
const forms = ".github/ISSUE_TEMPLATE";
const all = [
  "AGENTS.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  ".github/pull_request_template.md",
];

describe.each(all)("%s", (name) => {
  const text = read(name);
  const folder = name.replace(/[^/]*$/, "");

  it("names only commands that exist", () => {
    expect(text).not.toBe("");
    for (const [, command = ""] of text.matchAll(/\bpnpm ([a-z][\w:-]*)/g))
      expect(["install", "exec", ...Object.keys(scripts)]).toContain(command);
  });

  it("links only to files that exist", () => {
    for (const [, to = ""] of text.matchAll(/\]\(([^)#]+)[^)]*\)/g))
      if (!to.startsWith("https://"))
        expect(existsSync(file(folder + to)), to).toBe(true);
  });
});

describe("AGENTS.md", () => {
  const text = read("AGENTS.md");

  it("names only paths that exist", () => {
    const paths = [...text.matchAll(/`((?:[\w.-]+\/)+[\w.-]*)`/g)].map(
      ([, path = ""]) => path,
    );
    expect(paths.length).toBeGreaterThan(10);
    for (const path of paths) expect(existsSync(file(path)), path).toBe(true);
  });

  it("maps every file of the core and every adapter", () => {
    for (const folder of ["src/core", "src/adapters"])
      for (const name of readdirSync(file(folder)))
        expect(text, name).toContain(`\`${name}\``);
  });

  it("is what Claude Code reads", () => {
    expect(read("CLAUDE.md").trim()).toBe("@AGENTS.md");
  });
});

it("asks for the Node.js and pnpm versions the package needs", () => {
  const text = read("CONTRIBUTING.md");
  expect(text).toContain(engines.node.replace(">=", ""));
  expect(text).toContain(packageManager.replace("@", " "));
});

describe("issue forms", () => {
  const names = existsSync(file(forms)) ? readdirSync(file(forms)) : [];

  it("cover bugs, assistants, and docs tools and themes", () => {
    expect(names.sort()).toEqual([
      "1-bug.yml",
      "2-assistant.yml",
      "3-docs-tool.yml",
      "config.yml",
    ]);
  });

  // GitHub hides a form with a mistake in it, and says so nowhere else.
  it.each(names.filter((name) => name !== "config.yml"))(
    "%s has what GitHub needs",
    (name) => {
      const text = read(`${forms}/${name}`);
      const keys = [...text.matchAll(/^(\w+):/gm)].map(([, key]) => key);
      expect(keys).toEqual(["name", "description", "labels", "body"]);
      expect(text).toMatch(/^name: .{4,}$/m);
      const [, ...fields] = text.split(/^ {2}- type: /m);
      const ids = fields.flatMap(
        (field) => field.match(/^ {4}id: ([\w-]+)$/m)?.[1] ?? [],
      );
      const labels = fields.flatMap(
        (field) => field.match(/^ {6}label: (.+)$/m)?.[1] ?? [],
      );
      expect(new Set(ids).size).toBe(ids.length);
      expect(new Set(labels).size).toBe(labels.length);
      for (const field of fields) {
        expect(field).toMatch(/^(markdown|input|textarea|dropdown)\n/);
        expect(field).toMatch(
          field.startsWith("markdown") ? /^ {6}value: /m : /^ {6}label: /m,
        );
      }
    },
  );
});
