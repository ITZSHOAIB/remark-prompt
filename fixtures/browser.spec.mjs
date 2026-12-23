import { AxeBuilder } from "@axe-core/playwright";
import { test as base, expect } from "@playwright/test";

// Known problems in the hosts' own code blocks, allowed only inside
// `.remark-prompt-source`: Docusaurus's Prism theme has a low-contrast token,
// and Starlight's Expressive Code doesn't make a hidden block focusable.
const allowed = {
  docusaurus: ["color-contrast"],
  starlight: ["scrollable-region-focusable"],
  fumadocs: [],
};
// Starlight loads a new document for every link.
const clientNavigation = { docusaurus: true, starlight: false, fumadocs: true };

const test = base.extend({
  // Never reach a real service, and fail on any uncaught page error.
  page: async ({ page, context, baseURL }, use) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await context.route(
      (url) => url.origin !== baseURL,
      (route) => route.fulfill({ contentType: "text/html", body: "stub" }),
    );
    await use(page);
    expect(errors).toEqual([]);
  },
});

const block = (page, start) =>
  page.locator(`.remark-prompt[data-prompt^="${start}"]`);
const preview = (prompt) => prompt.locator(".remark-prompt-preview");
const source = (prompt) => prompt.locator(".remark-prompt-source");
const promptText = (prompt) => prompt.getAttribute("data-prompt");
const service = (prompt, name) =>
  prompt.getByRole("button", { name: `Open in ${name}`, exact: true });

const viewLabel = (prompt, name) =>
  prompt.locator(".remark-prompt-views").getByText(name, { exact: true });

// Windows adds \r in its clipboard and in checked-out files.
const unix = (text) => text.replaceAll("\r\n", "\n");
const clipboard = async (page) =>
  unix(await page.evaluate(() => navigator.clipboard.readText()));

const openedBy = async (page, control) => {
  const [opened] = await Promise.all([
    page.context().waitForEvent("page"),
    control.click(),
  ]);
  await opened.waitForLoadState();
  const url = new URL(opened.url());
  await opened.close();
  await page.bringToFront();
  return url;
};

const copies = async (page, prompt) => {
  await page.evaluate(() => navigator.clipboard.writeText("not copied"));
  await prompt.locator(".remark-prompt-copy").click();
  await expect.poll(() => clipboard(page)).toBe(await promptText(prompt));
};

const checkViews = async (prompt, view) => {
  await expect(preview(prompt)).toBeVisible({ visible: view === "preview" });
  await expect(source(prompt)).toBeVisible({ visible: view === "markdown" });
};

for (const host of Object.keys(allowed)) {
  test.describe(host, () => {
    test("collapses by mouse and keyboard", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Keep the zero-width");
      const title = prompt.locator("summary");
      await expect(preview(prompt)).toBeHidden();
      await title.click();
      await expect(preview(prompt)).toBeVisible();
      await title.click();
      await expect(preview(prompt)).toBeHidden();
      await title.press("Enter");
      await expect(preview(prompt)).toBeVisible();
      await title.press("Enter");
      await expect(preview(prompt)).toBeHidden();
    });

    test("switches views by mouse and arrow keys", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Add an example");
      await checkViews(prompt, "preview");
      await viewLabel(prompt, "Markdown").click();
      await checkViews(prompt, "markdown");
      await prompt.getByRole("radio", { name: "Markdown" }).press("ArrowLeft");
      await checkViews(prompt, "preview");
      await prompt.getByRole("radio", { name: "Preview" }).press("ArrowRight");
      await checkViews(prompt, "markdown");
    });

    test("copies the exact text of every prompt", async ({ page }) => {
      for (const [route, count] of [
        ["", 2],
        ["fences/", 5],
      ]) {
        await page.goto(`/${host}/${route}`);
        const prompts = page.locator(".remark-prompt");
        await expect(prompts).toHaveCount(count);
        for (const prompt of await prompts.all()) await copies(page, prompt);
      }
    });

    test("opens a form service with the prompt and fixed values", async ({
      page,
    }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Send this to the fixture");
      const url = await openedBy(page, service(prompt, "Fixture assistant"));
      expect(url.origin + url.pathname).toBe("https://assistant.example/ask");
      expect([...url.searchParams]).toEqual([
        ["source", "docs"],
        ["q", await promptText(prompt)],
      ]);
    });

    test("copies the prompt, then opens the bare page", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Compare a&b");
      await page.evaluate(async () => {
        const { clipboard } = navigator;
        await clipboard.writeText("not copied");
        const write = clipboard.writeText.bind(clipboard);
        clipboard.writeText = (text) => {
          window.clickWasActive = navigator.userActivation.isActive;
          return write(text);
        };
      });
      const url = await openedBy(page, service(prompt, "Gemini"));
      // Readers haven't granted clipboard access as this test has, so the copy
      // must start before opening the window uses up their click.
      expect(await page.evaluate(() => window.clickWasActive)).toBe(true);
      expect(url.href).toBe("https://gemini.google.com/app");
      await expect.poll(() => clipboard(page)).toBe(await promptText(prompt));
    });

    test("opens a link service with the exact prompt", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Compare a&b");
      const url = await openedBy(
        page,
        prompt.getByRole("link", { name: "Open in Fixture link" }),
      );
      expect(url.origin + url.pathname).toBe("https://assistant.example/");
      expect(unix(decodeURIComponent(url.hash))).toBe(
        `#prompt=${await promptText(prompt)}`,
      );
    });

    test("copies after following a link to another page", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      await page.evaluate(() => {
        window.sameDocument = true;
      });
      await page.locator(`a[href="/${host}/"]:visible`).first().click();
      const prompt = block(page, "Summarize **the work**");
      await expect(prompt).toBeVisible();
      expect(await page.evaluate(() => Boolean(window.sameDocument))).toBe(
        clientNavigation[host],
      );
      await copies(page, prompt);
    });

    test.describe("without JavaScript", () => {
      test.use({ javaScriptEnabled: false });

      test("still collapses, switches and opens forms", async ({ page }) => {
        await page.goto(`/${host}/fences/`);
        const prompt = block(page, "Send this to the fixture");
        await expect(preview(prompt)).toBeHidden();
        await prompt.locator("summary").click();
        await checkViews(prompt, "preview");
        await viewLabel(prompt, "Markdown").click();
        await checkViews(prompt, "markdown");
        await expect(prompt.locator(".remark-prompt-copy")).toBeHidden();
        const url = await openedBy(page, service(prompt, "Fixture assistant"));
        expect(url.searchParams.get("q")).toBe(await promptText(prompt));
      });
    });

    for (const colorScheme of ["light", "dark"]) {
      test.describe(`in ${colorScheme} mode`, () => {
        test.use({ colorScheme });

        test("has no accessibility violations", async ({ page }) => {
          const scan = async (state) => {
            const { violations } = await new AxeBuilder({ page })
              .include(".remark-prompt")
              .analyze();
            const problems = [];
            for (const { id, help, nodes } of violations)
              for (const { target, html } of nodes) {
                const inSource = await page
                  .locator(target.join(" "))
                  .first()
                  .evaluate((node) => !!node.closest(".remark-prompt-source"));
                if (!(inSource && allowed[host].includes(id)))
                  problems.push(`${state}: ${id}: ${help}: ${html}`);
              }
            expect(problems).toEqual([]);
          };

          for (const route of ["", "fences/"]) {
            await page.goto(`/${host}/${route}`);
            await expect(page.locator(".remark-prompt").first()).toBeVisible();
            await scan("as loaded");
            for (const prompt of await page.locator(".remark-prompt").all()) {
              if (await preview(prompt).isHidden())
                await prompt.locator("summary").click();
              await expect(preview(prompt)).toBeVisible();
            }
            await scan("expanded");
            for (const prompt of await page.locator(".remark-prompt").all())
              await prompt.getByRole("radio", { name: "Markdown" }).check();
            await scan("Markdown view");
          }
        });
      });
    }
  });
}
