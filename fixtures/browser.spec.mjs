import { AxeBuilder } from "@axe-core/playwright";
import { test as base, expect } from "@playwright/test";

// Known problems in the hosts' own themes, allowed only where the theme decides:
// the code block, and links in the preview. Docusaurus's Prism theme and link
// color, and Fumadocs's Shiki theme, have low-contrast colors. Starlight's
// Expressive Code doesn't make a hidden block focusable, and makes each block that
// scrolls sideways a region with no name.
const themed = ".remark-prompt-source, .remark-prompt-preview a";
const allowed = {
  docusaurus: ["color-contrast"],
  starlight: ["scrollable-region-focusable", "landmark-unique"],
  fumadocs: ["color-contrast"],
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
const copyAndOpen = (prompt, name) =>
  prompt.getByRole("button", {
    name: `Copy the prompt and open ${name}`,
    exact: true,
  });
const status = (prompt) => prompt.getByRole("status");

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

const looksSelected = (prompt, name) =>
  viewLabel(prompt, name).evaluate(
    (label) => getComputedStyle(label).textDecorationLine === "underline",
  );

const checkViews = async (prompt, view) => {
  expect(await looksSelected(prompt, "Preview")).toBe(view === "preview");
  expect(await looksSelected(prompt, "Markdown")).toBe(view === "markdown");
  await expect(preview(prompt)).toBeVisible({ visible: view === "preview" });
  await expect(source(prompt)).toBeVisible({ visible: view === "markdown" });
};

test("links to each site, and has no accessibility violations", async ({
  page,
}) => {
  await page.goto("/");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  for (const host of Object.keys(allowed)) {
    await page.getByRole("link", { name: host }).click();
    await expect(page).toHaveURL(`/${host}/`);
    await expect(block(page, "Add remark-prompt")).toBeVisible();
    await page.goBack();
  }
});

test("answers unknown addresses with a 404 page", async ({ page }) => {
  for (const route of ["nope", "nope/deeper/", "docusaurus/nope/"]) {
    const response = await page.goto(`/${route}`);
    expect(response.status(), route).toBe(404);
    await expect(page.getByText(/not found/i).first()).toBeVisible();
  }
});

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
      await page.emulateMedia({ forcedColors: "active" });
      await checkViews(prompt, "preview");
      await page.emulateMedia({ forcedColors: "none" });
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
        ["markdown/", 2],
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
      const url = await openedBy(page, copyAndOpen(prompt, "Gemini"));
      // Readers haven't granted clipboard access as this test has, so the copy
      // must start before opening the window uses up their click.
      expect(await page.evaluate(() => window.clickWasActive)).toBe(true);
      expect(url.href).toBe("https://gemini.google.com/app");
      await expect.poll(() => clipboard(page)).toBe(await promptText(prompt));
      await expect(status(prompt)).toHaveText(
        "Prompt copied. Paste it into Gemini.",
      );
    });

    test("copies an over-limit prompt and opens the service without it", async ({
      page,
    }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Repeat this sentence.");
      await page.evaluate(() => navigator.clipboard.writeText("not copied"));
      const url = await openedBy(page, copyAndOpen(prompt, "Claude"));
      expect(url.href).toBe("https://claude.ai/new");
      await expect.poll(() => clipboard(page)).toBe(await promptText(prompt));
      await expect(prompt.locator("form, a[href*=Repeat]")).toHaveCount(0);
    });

    test("works by keyboard and announces each copy", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Compare a&b");
      await expect(status(prompt)).toBeEmpty();
      // Every text the status has shown. It must empty before a repeat, or
      // screen readers may not announce it.
      await status(prompt).evaluate((node) => {
        window.said = [];
        new MutationObserver(() => window.said.push(node.textContent)).observe(
          node,
          { childList: true },
        );
      });
      const said = () => page.evaluate(() => window.said);
      await prompt.locator("summary").focus();
      await page.keyboard.press("Tab");
      const copy = prompt.locator(".remark-prompt-copy");
      await expect(copy).toBeFocused();
      await page.keyboard.press("Enter");
      await expect.poll(said).toEqual(["Prompt copied."]);
      await page.keyboard.press("Space");
      await expect.poll(said).toEqual(["Prompt copied.", "", "Prompt copied."]);
      await page.keyboard.press("Tab");
      await expect(copyAndOpen(prompt, "Gemini")).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        prompt.getByRole("link", { name: "Open in Fixture link" }),
      ).toBeFocused();
    });

    test("says when copying failed, until it works", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Compare a&b");
      const copy = prompt.locator(".remark-prompt-copy");
      await page.evaluate(() => {
        const { clipboard } = navigator;
        window.write = clipboard.writeText.bind(clipboard);
        clipboard.writeText = () => Promise.reject(new Error("refused"));
      });
      await copy.click();
      await expect(status(prompt)).toHaveText(
        "Couldn't copy the prompt. Select and copy it from the Markdown view.",
      );
      await expect(copy).toHaveAttribute("data-copy-failed", "");
      // The service still opens.
      const url = await openedBy(page, copyAndOpen(prompt, "Gemini"));
      expect(url.href).toBe("https://gemini.google.com/app");
      await expect(status(prompt)).toContainText("Couldn't copy");
      await page.evaluate(() => {
        navigator.clipboard.writeText = window.write;
      });
      await copy.click();
      await expect(status(prompt)).toHaveText("Prompt copied.");
      await expect(prompt.locator("[data-copy-failed]")).toHaveCount(0);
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
      const prompt = block(page, "Add remark-prompt");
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
        const other = block(page, "Compare a&b");
        await expect(other.locator("[data-open-url]")).toBeHidden();
        await expect(other.getByRole("link")).toBeVisible();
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
                const isThemed = await page
                  .locator(target.join(" "))
                  .first()
                  .evaluate((node, where) => !!node.closest(where), themed);
                if (!(isThemed && allowed[host].includes(id)))
                  problems.push(`${state}: ${id}: ${help}: ${html}`);
              }
            expect(problems).toEqual([]);
          };

          for (const route of ["", "markdown/", "fences/"]) {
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
            const [first] = await page.locator(".remark-prompt").all();
            await first.locator(".remark-prompt-copy").click();
            await expect(status(first)).toHaveText("Prompt copied.");
            await scan("after copying");
          }
        });
      });
    }
  });
}
