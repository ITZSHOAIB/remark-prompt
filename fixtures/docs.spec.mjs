import { readdir, readFile } from "node:fs/promises";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  "/docs/",
  "/docs/quick-start/",
  "/docs/setup/docusaurus/",
  "/docs/setup/starlight/",
  "/docs/setup/fumadocs/",
  "/docs/setup/nextra/",
  "/docs/setup/rspress/",
  "/docs/setup/unified/",
  "/docs/writing-prompts/",
  "/docs/customize/themes/",
  "/docs/customize/colors/",
  "/docs/customize/buttons/",
  "/docs/customize/icons/",
  "/docs/customize/layout/",
  "/docs/customize/one-prompt/",
  "/docs/customize/assistants/",
  "/docs/customize/classes/",
  "/docs/reference/",
];
const address = "https://remark-prompt.sohab.dev";
const still = { reducedMotion: "reduce" };
const example = (page, name) =>
  page.locator(".example", { has: page.getByRole("tablist", { name }) });

test.describe("docs site", () => {
  test("is linked from the landing page, and links back", async ({ page }) => {
    await page.goto("/");
    await page.locator("header").getByRole("link", { name: "Docs" }).click();
    await expect(page).toHaveURL("/docs/");
    await expect(page.locator("h1")).toBeVisible();
    await page
      .getByRole("link", { name: "remark-prompt", exact: true })
      .click();
    await expect(page).toHaveURL("/");
    const headers = await (await page.request.get("/_headers")).text();
    expect(headers).not.toContain("/docs/*");
  });

  test("every page has its own title, description and address, and no broken link", async ({
    page,
    request,
  }) => {
    const seen = new Set();
    const missing = [];
    page.on("response", (response) => {
      if (!response.ok()) missing.push(response.url());
    });
    for (const path of pages) {
      await page.goto(path);
      const title = await page.title();
      const description = await page
        .locator('meta[name="description"]')
        .getAttribute("content");
      expect(description, path).toBeTruthy();
      for (const text of [title, description]) {
        expect(seen, text).not.toContain(text);
        seen.add(text);
      }
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `${address}${path}`,
      );
      await page.waitForLoadState("networkidle");
      expect(missing, path).toEqual([]);
      const image = await page
        .locator('meta[property="og:image"]')
        .getAttribute("content");
      expect((await request.get(new URL(image).pathname)).ok()).toBe(true);
      const links = await page
        .locator("a[href]")
        .evaluateAll((all) => all.map(({ href }) => href));
      for (const href of new Set(links)) {
        const url = new URL(href);
        if (url.origin !== new URL(page.url()).origin) continue;
        const response = await request.get(url.pathname);
        expect(response.ok(), `${path} links to ${href}`).toBe(true);
        if (url.hash)
          expect(await response.text(), href).toContain(
            `id="${decodeURIComponent(url.hash.slice(1))}"`,
          );
      }
    }
  });

  test("search engines and AI tools can find every page", async ({
    request,
  }) => {
    const read = async (path) => {
      const response = await request.get(path);
      expect(response.ok(), path).toBe(true);
      return response.text();
    };
    expect(await read("/robots.txt")).toContain(`${address}/sitemap.xml`);
    const sitemap = await read("/sitemap.xml");
    expect(
      [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url).sort(),
    ).toEqual(["/", ...pages].map((path) => address + path).sort());

    const list = await read("/llms.txt");
    expect(list).toContain("/docs/md/reference.md");
    expect(list).not.toContain("README");
    const links = [...list.matchAll(/\]\((\S+\.md)\)/g)].map(([, url]) => url);
    expect(links).toHaveLength(pages.length);
    for (const url of links) {
      const text = await read(new URL(url).pathname);
      expect(text, url).toMatch(/^# \S/);
      // Only Markdown is left, with addresses that work from anywhere.
      expect(text, url).not.toMatch(/<\/?Example|<Chameleon|\]\(\//);
    }
    const prompts = await read("/docs/md/writing-prompts.md");
    expect(prompts).toContain('```prompt title="Plan a migration" open');
    expect(prompts).toContain("menu: [");
  });

  test("a page can be copied, or opened in an AI", async ({ page }) => {
    await page.goto("/docs/setup/nextra/");
    await page.getByRole("button", { name: "Copy page" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toMatch(/^# Set up in Nextra/);
    for (const [name, start] of [
      ["Claude", "https://claude.ai/new?q="],
      ["ChatGPT", "https://chatgpt.com/?prompt="],
    ]) {
      const href = await page
        .getByRole("link", { name: `Open in ${name}` })
        .getAttribute("href");
      expect(href.startsWith(start)).toBe(true);
      expect(decodeURIComponent(href)).toContain(
        `${address}/docs/md/setup/nextra.md`,
      );
    }
  });

  test("the setup pages link to their live demo", async ({ page }) => {
    for (const name of ["docusaurus", "starlight", "fumadocs"]) {
      await page.goto(`/docs/setup/${name}/`);
      await expect(
        page.locator(`main a[href="${address}/${name}/"]`),
      ).toBeVisible();
    }
  });

  test("an example shows the block its Markdown and config make", async ({
    page,
  }) => {
    await page.goto("/docs/writing-prompts/");
    // As on any page of a site: lists keep their numbers.
    await expect(
      example(page, "A title, already open").locator("ol").first(),
    ).toHaveCSS("list-style-type", "decimal");
    await expect(
      example(page, "A shortened prompt").getByText("Show all"),
    ).toBeVisible();
    const menu = example(page, "A menu of assistants");
    const block = menu.locator(".remark-prompt");
    await expect(block.locator(".remark-prompt-menu")).toBeVisible();
    await menu.getByRole("tab", { name: "Markdown" }).click();
    await expect(block).toBeHidden();
    const written = await menu.getByRole("tabpanel").textContent();
    expect(written).toContain(await block.getAttribute("data-prompt"));
    // By keyboard.
    await page.keyboard.press("ArrowRight");
    await expect(menu.getByRole("tab", { name: "Config" })).toBeFocused();
    await expect(menu.getByRole("tabpanel")).toContainText("menu:");
    await menu.getByRole("tab", { name: "Preview" }).click();
    await block.locator(".remark-prompt-copy").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      await block.getAttribute("data-prompt"),
    );
    // Two blocks with the same id would open and switch each other.
    const ids = await page
      .locator("[id]")
      .evaluateAll((all) => all.map(({ id }) => id));
    expect(ids).toEqual([...new Set(ids)]);
  });

  test("a mistake in an example stops the build", async () => {
    const { default: remarkExample } = await import("../site/lib/example.mjs");
    const build = (meta, config, css) => {
      const code = (value, lang) => ({ type: "code", lang, value });
      const node = {
        type: "mdxJsxFlowElement",
        name: "Example",
        attributes: [{ type: "mdxJsxAttribute", name: "label", value: "Mine" }],
        children: [
          code("written", "md"),
          ...(config ? [code(config, "js")] : []),
          ...(css ? [code(css, "css")] : []),
        ],
      };
      const parsed = {
        type: "root",
        children: [{ type: "code", lang: "prompt", meta, value: "Hi" }],
      };
      const tree = { type: "root", children: [node] };
      remarkExample.call({ parse: () => parsed })(tree);
      return JSON.stringify(tree);
    };
    expect(build("claude")).toContain("Preview");
    expect(() => build("cluade")).toThrow(/Mine.*cluade/);
    expect(() => build("theme=crad")).toThrow(/Mine.*crad/);
    expect(() => build("", 'remarkPrompt({ services: ["nope"] });')).toThrow(
      /nope/,
    );
    const style = (css) => build("", "", css);
    expect(style('@import "remark-prompt/themes/card.css";')).toContain(
      "--remark-prompt-shadow",
    );
    expect(() => style('@import "remark-prompt/themes/crad.css";')).toThrow(
      /Mine.*crad/,
    );
    expect(() => style(":root { --remark-prompt-raduis: 0px; }")).toThrow(
      /Mine.*raduis/,
    );
  });

  test("an example's CSS changes its own block, and no other", async ({
    page,
  }) => {
    await page.goto("/docs/customize/themes/");
    const block = (name) =>
      page.locator(`.example:has([aria-label="${name}"]) .remark-prompt`);
    await expect(block("Card")).toHaveCSS("border-radius", "16px");
    await expect(block("Terminal")).toHaveCSS("border-radius", "0px");
    // The one above it, with a change of its own.
    await expect(block("Card, less round")).toHaveCSS("border-radius", "8px");
    const card = example(page, "Card, less round");
    await card.getByRole("tab", { name: "CSS" }).click();
    await expect(card.getByRole("tabpanel")).toContainText(
      '@import "remark-prompt/themes/card.css";',
    );
  });

  test("a preview is a plain page, unless its example is about color", async ({
    page,
  }) => {
    const colors = (label) =>
      example(page, label)
        .locator(".remark-prompt")
        .evaluate((block) => {
          const { color, borderTopColor } = getComputedStyle(block);
          const { backgroundColor } = getComputedStyle(block.parentElement);
          return [color, borderTopColor, backgroundColor];
        });
    const isGray = (color) =>
      new Set(color.match(/\d+/g).slice(0, 3)).size === 1;
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/docs/customize/colors/");
      const edge = (label) =>
        example(page, label)
          .locator(".remark-prompt")
          .evaluate((block) => block.getBoundingClientRect().left);
      expect(await edge("A brand color")).toBeCloseTo(
        await edge("On a yellow page"),
        -1,
      );
      expect((await colors("A brand color")).filter(isGray)).toHaveLength(3);
      expect(
        (await colors("On a yellow page")).slice(0, 2).filter(isGray),
      ).toEqual([]);
    }
  });

  test("every way to customize a prompt has an example", async () => {
    const folder = new URL("../site/content/customize/", import.meta.url);
    const text = async (url) => (await readFile(url, "utf8")).toString();
    const written = (
      await Promise.all(
        ["../writing-prompts.mdx", ...(await readdir(folder))].map((file) =>
          text(new URL(file, folder)),
        ),
      )
    ).join("\n");
    const examples = [
      ...written.matchAll(/<Example[\s\S]*?<\/Example>/g),
    ].join();
    for (const setting of [
      ..."buttons menu icons iconOnly fullColor buttonsPosition views".split(
        " ",
      ),
      ..."excerpt customServices maxLength classes".split(" "),
    ])
      expect(examples, setting).toMatch(new RegExp(`\\b${setting}: `));
    for (const theme of ["card", "line", "minimal", "terminal"])
      expect(examples).toContain(`themes/${theme}.css`);
    const { settingNames } = await import("../dist/core/settings.js");
    const fences = examples.match(/^(```|:::)prompt.*/gm).join();
    for (const name of [...settingNames, "class"])
      expect(fences).toContain(` ${name}`);
  });

  test("search finds a page without a server", async ({ page }) => {
    await page.goto("/docs/");
    await page.getByRole("button", { name: "Search" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox").fill("directive");
    await dialog.getByRole("option", { name: /Writing prompts/ }).click();
    await expect(page).toHaveURL(/\/docs\/writing-prompts\//);
    await page.keyboard.press("Control+k");
    await dialog.getByRole("combobox").fill("assistants");
    await expect(dialog.getByRole("option").nth(1)).toBeVisible();
    await expect(dialog).not.toContainText("code-tab");
    // An option, a label and a variable.
    for (const name of [
      "customServices",
      "pasteInto",
      "--remark-prompt-tooltip-color",
    ]) {
      await dialog.getByRole("combobox").fill(name);
      await expect(
        dialog.getByRole("option", { name: /Reference/ }).first(),
        name,
      ).toBeVisible();
      await expect(
        dialog.getByRole("option").filter({ hasText: name }).first(),
      ).toBeVisible();
    }
  });

  test("a translated block has every label in its language", async ({
    page,
  }) => {
    await page.goto("/docs/reference/");
    const block = example(page, "In French").locator(".remark-prompt");
    await expect(block.locator(".remark-prompt-copy")).toHaveText("Copier");
    // The site's code block has a "Copy Text" of its own, so only our parts.
    for (const part of ["title", "views", "actions"])
      await expect(block.locator(`.remark-prompt-${part}`)).not.toContainText(
        /Copy|Open|Raw|Show/,
      );
  });

  test("the long tables fit on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/docs/reference/");
    const widths = await page
      .locator("main table")
      .evaluateAll((all) =>
        all.map((table) => table.scrollWidth - table.parentElement.clientWidth),
      );
    expect(widths.length).toBeGreaterThan(6);
    for (const extra of widths) expect(extra).toBeLessThanOrEqual(0);
  });

  test("the page list works on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/docs/");
    const list = page.locator(".pages");
    await list.locator("summary").click();
    await list.getByRole("link", { name: "Writing prompts" }).click();
    await expect(page.locator("h1")).toHaveText("Writing prompts");
    await expect(list.locator("summary")).toHaveText("Writing prompts");
    await expect(list.getByRole("link").first()).toBeHidden();
  });

  for (const colorScheme of ["light", "dark"])
    test(`fits every width, and has no accessibility violations: ${colorScheme}`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ ...still, colorScheme });
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        for (const path of pages) {
          const where = `${path} ${width}px`;
          expect((await page.goto(path)).ok(), where).toBe(true);
          const wide = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          expect(wide, where).toBeLessThanOrEqual(0);
          if (width === 320) continue;
          const check = async () =>
            expect(
              (await new AxeBuilder({ page }).analyze()).violations,
              where,
            ).toEqual([]);
          await check();
          const tabs = await page.getByRole("tab", { name: "Markdown" }).all();
          for (const tab of tabs) await tab.click();
          if (tabs.length) await check();
        }
      }
    });

  test("shows everything without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/docs/writing-prompts/");
    const menu = example(page, "A menu of assistants");
    await expect(menu.locator(".remark-prompt")).toBeVisible();
    await expect(menu.getByText("menu:")).toBeVisible();
    await expect(page.getByRole("button", { name: "Search" })).toBeHidden();
    await context.close();
  });
});
