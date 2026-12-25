import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = ["/docs/", "/docs/writing-prompts/"];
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
    const build = (meta, config) => {
      const code = (value) => ({ type: "code", value });
      const node = {
        type: "mdxJsxFlowElement",
        name: "Example",
        attributes: [{ type: "mdxJsxAttribute", name: "label", value: "Mine" }],
        children: [code("written"), ...(config ? [code(config)] : [])],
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

  test("fits every width, and has no accessibility violations", async ({
    page,
  }) => {
    test.slow();
    for (const colorScheme of ["light", "dark"])
      for (const width of [320, 390, 1280]) {
        await page.emulateMedia({ ...still, colorScheme });
        await page.setViewportSize({ width, height: 844 });
        for (const path of pages) {
          const where = `${path} ${colorScheme} ${width}px`;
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
          for (const tab of await page
            .getByRole("tab", { name: "Markdown" })
            .all())
            await tab.click();
          await check();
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
