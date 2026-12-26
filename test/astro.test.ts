import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "vitest";
import promptAssets from "../src/astro.js";

const root = resolve("site");

function setup() {
  const { hooks } = promptAssets();
  const scripts: string[][] = [];
  const plugins: ReturnType<typeof plugin>[] = [];
  function plugin(
    config: Parameters<
      Parameters<(typeof hooks)["astro:config:setup"]>[0]["updateConfig"]
    >[0],
  ) {
    const [first] = config.vite.plugins;
    if (!first) throw new Error("Expected a Vite plugin.");
    return first;
  }
  hooks["astro:config:setup"]({
    config: { root: pathToFileURL(`${root}/`) },
    injectScript: (...script) => scripts.push(script),
    updateConfig: (config) => plugins.push(plugin(config)),
  });
  hooks["astro:routes:resolved"]({
    routes: [
      {
        origin: "external",
        type: "page",
        entrypoint: "../theme/page.astro",
      },
      { origin: "external", type: "endpoint", entrypoint: "../theme/feed.ts" },
      { origin: "project", type: "page", entrypoint: "src/pages/own.astro" },
    ],
  });
  const [vite] = plugins;
  if (!vite) throw new Error("Expected a Vite plugin.");
  return { scripts, transform: vite.transform };
}

const file = (path: string) => resolve(root, path).replaceAll("\\", "/");

test("loads the client and the styles through Astro", () => {
  expect(setup().scripts).toEqual([
    ["page", 'import "remark-prompt/client";'],
    ["page-ssr", 'import "remark-prompt/styles.css";'],
  ]);
});

// By path: with pnpm, a page inside another package can't import by name.
test("adds the styles to pages that other integrations add", () => {
  expect(setup().transform("page", file("../theme/page.astro"))?.code).toMatch(
    /^import "[^"\\]*\/styles\.css";\npage$/,
  );
});

test.each([
  "../theme/feed.ts",
  "../theme/page.astro?astro&type=style&index=0&lang.css",
  "src/pages/own.astro",
])("leaves %s alone", (path) => {
  expect(setup().transform("code", file(path))).toBeUndefined();
});
