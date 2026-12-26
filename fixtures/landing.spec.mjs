import { readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import remarkPrompt from "../dist/index.js";

const hosts = ["Docusaurus", "Starlight", "Fumadocs"];
const sizes = [
  [1280, 800],
  [390, 844],
];
const docs = (page) =>
  readFileSync(
    new URL(`../site/content/${page}.mdx`, import.meta.url),
    "utf8",
  ).replaceAll("\r\n", "\n");
const demoPage = readFileSync(
  new URL("content/index.md", import.meta.url),
  "utf8",
);

// Windows adds a carriage return to each line on the clipboard.
const clipboard = async (page) =>
  (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
    "\r\n",
    "\n",
  );
const hero = (page) => page.locator("#top");
const live = (page) => page.locator("#try");
const pick = (scope, name) => scope.locator("label", { hasText: name }).click();
// Reduced motion shows the result at once, so nothing moves under the test.
const still = { reducedMotion: "reduce" };

test.describe("landing page", () => {
  test("says what it does, with the command and a real prompt, on the first screen", async ({
    page,
  }) => {
    await page.emulateMedia(still);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(page.locator("h1")).toBeInViewport({ ratio: 1 });
      await expect(
        hero(page).getByText("npm install remark-prompt"),
      ).toBeInViewport({ ratio: 1 });
      await expect(hero(page).locator(".remark-prompt-title")).toBeInViewport({
        ratio: 1,
      });
      await expect(hero(page).locator(".remark-prompt-copy")).toBeInViewport({
        ratio: 1,
      });
    }
    await hero(page).getByRole("button", { name: "Copy the command" }).click();
    await expect.poll(() => clipboard(page)).toBe("npm install remark-prompt");
  });

  test("the chameleon turns Markdown into the block, and a color into a new look", async ({
    page,
  }) => {
    await page.goto("/");
    const written = hero(page).locator(".written");
    const block = hero(page).locator(".remark-prompt");
    // By itself, once.
    await expect(block).toBeVisible();
    await expect(written).toBeHidden();
    await pick(hero(page), "You write");
    await expect(written).toContainText(
      '```prompt title="Send a welcome email"',
    );
    await expect(block).toBeHidden();
    await pick(hero(page), "Readers get");
    await expect(block).toBeVisible();

    const before = await block
      .locator(".remark-prompt-copy")
      .evaluate((button) => getComputedStyle(button).borderTopColor);
    // A color tapped while the chameleon is still eating is not lost.
    await pick(hero(page), "You write");
    await pick(hero(page), "Readers get");
    await hero(page).getByRole("button", { name: "Pink" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-look", "pink");
    await expect
      .poll(() =>
        block
          .locator(".remark-prompt-copy")
          .evaluate((button) => getComputedStyle(button).borderTopColor),
      )
      .not.toBe(before);
  });

  test("a tap or scroll on arrival doesn't stop the chameleon from eating the Markdown", async ({
    page,
  }) => {
    for (const early of [
      () => page.locator("h1").click(),
      () => page.mouse.wheel(0, 60),
    ]) {
      await page.goto("/");
      const ate = page.waitForSelector("#air .tongue", { state: "attached" });
      await early();
      await ate;
      await expect(hero(page).locator(".remark-prompt")).toBeVisible();
    }
  });

  test("the chameleon asks for a color, and changes nothing before it gets one", async ({
    page,
  }) => {
    test.slow();
    const says = hero(page).locator(".says");
    const hops = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(({ effect }) => effect.target?.matches(".food button"))
            .filter((it) => !(it instanceof CSSTransition)).length,
      );
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      await expect(says).toBeHidden();
      await expect(says).toHaveText("I’m hungry. Feed me a color!");
      await expect(says).toBeVisible();
      await expect.poll(hops, { intervals: [50] }).toBeGreaterThan(0);
      await expect(page.locator("html")).not.toHaveAttribute("data-look");
      await hero(page).getByRole("button", { name: "Pink" }).click();
      await expect(says).toHaveText("Yum! Your docs’ colors work too.");
      await expect(says).toBeHidden({ timeout: 8000 });
      await hero(page).getByRole("button", { name: "Blue" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-look", "blue");
      await expect(says).toBeHidden();
    }
    // Nothing moves for readers who asked for that, but the words are there.
    await page.emulateMedia(still);
    await page.goto("/");
    await expect(says).toBeVisible();
    await page.waitForTimeout(2500);
    expect(await hops()).toBe(0);
  });

  test("the chameleon's words cover nothing", async ({ page }) => {
    await page.emulateMedia(still);
    for (const width of [1280, 1024, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const says = hero(page).locator(".says");
      const check = async (state) => {
        await expect(says, state).toBeVisible();
        const a = await says.boundingBox();
        expect(a.x + a.width, state).toBeLessThanOrEqual(width);
        for (const other of await hero(page)
          .locator(".food button, .maker, .command, .machine, h1")
          .all()) {
          const b = await other.boundingBox();
          const apart =
            a.x >= b.x + b.width ||
            b.x >= a.x + a.width ||
            a.y >= b.y + b.height ||
            b.y >= a.y + a.height;
          expect(apart, `${state}: ${await other.textContent()}`).toBe(true);
        }
      };
      await check(`${width}px, hungry`);
      await hero(page).getByRole("button", { name: "Pink" }).click();
      await check(`${width}px, fed`);
    }
  });

  test("an early tap or key shows the block, unless it chose the Markdown", async ({
    page,
  }) => {
    const block = hero(page).locator(".remark-prompt");
    await page.goto("/");
    await page.keyboard.press("Shift");
    await expect(block).toBeVisible();
    await page.goto("/");
    await page.locator("h1").click();
    await expect(block).toBeVisible();
    await page.goto("/");
    await pick(hero(page), "You write");
    await page.waitForTimeout(2500);
    await expect(block).toBeHidden();
  });

  test("turns typed Markdown into a block with the real package", async ({
    page,
  }) => {
    await page.goto("/");
    const editor = page.getByRole("textbox", { name: "Your Markdown" });
    await editor.scrollIntoViewIfNeeded();
    const block = live(page).locator(".remark-prompt");
    await expect(live(page)).toHaveAttribute("data-ready", "");
    await editor.fill(
      '```prompt title="Say hi" open claude\nSay **hi** to <NAME>.\n```',
    );
    await expect(block.locator(".remark-prompt-title")).toHaveText("Say hi");
    await expect(block.locator("strong")).toHaveText("hi");
    await expect(block.locator(".remark-prompt-service")).toHaveCount(1);

    // A word is added to the first line, or taken out of it.
    const gemini = live(page).getByRole("button", {
      name: "gemini",
      exact: true,
    });
    await gemini.click();
    await expect(editor).toHaveValue(/^```prompt .* open claude gemini\n/);
    await expect(gemini).toHaveAttribute("aria-pressed", "true");
    await expect(block.locator(".remark-prompt-service")).toHaveCount(2);
    await gemini.click();
    await expect(editor).toHaveValue(/ open claude\n/);

    await block.locator(".remark-prompt-copy").click();
    await expect.poll(() => clipboard(page)).toBe("Say **hi** to <NAME>.");

    await pick(live(page), ":::prompt");
    await expect(editor).toHaveValue(
      ':::prompt{title="Say hi" open claude}\nSay **hi** to <NAME>.\n:::',
    );
    await expect(block.locator(".remark-prompt-title")).toHaveText("Say hi");

    await editor.fill("```prompt cursro\nHi\n```");
    await expect(live(page).getByRole("status").last()).toContainText(
      'Unknown service "cursro"',
    );
    await editor.fill("Only text");
    await expect(live(page).getByRole("status").last()).toContainText("prompt");
  });

  for (const [width, height] of sizes)
    test(`tries the same prompt in three real sites, at the same spot, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      const sites = page.locator("#docs");
      const frame = sites.locator(".frame");
      await expect(frame.locator("iframe")).toHaveCount(0);
      await frame.scrollIntoViewIfNeeded();
      const tops = [];
      for (const host of ["Starlight", "Docusaurus", "Fumadocs"]) {
        await pick(sites, host);
        const site = page.frameLocator(`iframe[title*="${host}"]`);
        const prompt = site
          .locator(".remark-prompt")
          .filter({ hasText: "Add a welcome email" });
        await expect(prompt.locator(".remark-prompt-copy")).toBeInViewport();
        await expect(frame).not.toHaveAttribute("data-loading");
        await expect
          .poll(async () => {
            const [outer, inner] = [
              await frame.boundingBox(),
              await prompt.boundingBox(),
            ];
            return Math.abs(inner.y - outer.y - 128);
          })
          .toBeLessThan(6);
        tops.push((await prompt.boundingBox()).y);
        await prompt.locator(".remark-prompt-copy").click();
        await expect
          .poll(async () => demoPage.includes(await clipboard(page)))
          .toBe(true);
        await expect(
          sites
            .getByRole("link", { name: "Open full site" })
            .and(sites.locator(":visible")),
        ).toHaveAttribute("href", `/${host.toLowerCase()}/`);
      }
      // Part of the screen always stays outside the site, to scroll past it.
      expect((await frame.boundingBox()).height).toBeLessThan(height * 0.72);
    });

  test("previews the themes and button layouts, with settings to copy", async ({
    page,
  }) => {
    await page.emulateMedia(still);
    await page.goto("/");
    const look = page.locator("#look");
    const block = look.locator(".remark-prompt:visible");
    const style = (name) =>
      block.evaluate((element, key) => getComputedStyle(element)[key], name);
    await pick(look, "Card");
    expect(await style("boxShadow")).not.toBe("none");
    await look.getByRole("button", { name: "Copy the theme setting" }).click();
    await expect
      .poll(() => clipboard(page))
      .toBe('@import "remark-prompt/themes/card.css";');
    await pick(look, "Line");
    expect(await style("boxShadow")).toBe("none");

    await expect(block).toHaveCount(1);
    await pick(look, "Menu");
    await expect(block.locator(".remark-prompt-menu")).toBeVisible();
    await look.getByRole("button", { name: "Copy the button setting" }).click();
    await expect.poll(() => clipboard(page)).toContain("menu: [");
    await pick(look, "Icons");
    await expect(block.locator(".remark-prompt-copy")).toHaveAccessibleName(
      "Copy",
    );
    const { width } = await block.locator(".remark-prompt-copy").boundingBox();
    expect(width).toBeLessThan(60);
  });

  test("matches the docs on assistants", async ({ page }) => {
    await page.goto("/");
    // Every generated part is in place.
    expect(await page.content()).not.toContain("<!--");
    const table = docs("reference")
      .split("\n## Assistants\n")[1]
      .split("\n## ")[0];
    const services = [...table.matchAll(/^\| `([\w-]+)` \| ([^|]+) \|/gm)];
    // The heading says "Nine", so change it when this fails.
    expect(services).toHaveLength(9);
    await expect(page.locator("#services h2")).toHaveText(/^Nine /);
    await expect(page.locator("#services li")).toHaveCount(services.length);
    for (const [, id, label] of services) {
      const row = page.locator("#services li", {
        has: page.getByText(id, { exact: true }),
      });
      await expect(row, id).toContainText(label.trim());
    }
  });

  test("has one command and a link to each setup guide", async ({
    page,
    request,
  }) => {
    await page.emulateMedia(still);
    await page.goto("/");
    const section = page.locator("#docs");
    await expect(section.locator("code")).toHaveText([
      "npm install remark-prompt",
    ]);
    for (const name of [
      "docusaurus",
      "starlight",
      "fumadocs",
      "nextra",
      "rspress",
      "unified",
    ]) {
      const link = page.locator(`a[href="/docs/setup/${name}/"]`);
      await expect(link, name).toHaveCount(1);
      await expect(link, name).toBeVisible();
      const guide = await request.get(`/docs/setup/${name}/`);
      expect(guide.ok(), name).toBe(true);
    }
  });

  test("shows every block on a plain docs page, whatever the look", async ({
    page,
  }) => {
    await page.emulateMedia(still);
    const blocks = page.locator(".remark-prompt:visible");
    // What a block stands on: the closest color behind it.
    const behind = () =>
      blocks.evaluateAll((all) =>
        all.map((block) => {
          let node = block.parentElement;
          const color = () => getComputedStyle(node).backgroundColor;
          while (color() === "rgba(0, 0, 0, 0)") node = node.parentElement;
          return color();
        }),
      );
    const accents = new Set();
    for (const [colorScheme, plain] of [
      ["light", "rgb(255, 255, 255)"],
      ["dark", "rgb(22, 24, 23)"],
    ]) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      for (const look of ["Leaf", "Blue", "Sun", "Pink", "Night"]) {
        const color = hero(page).getByRole("button", { name: look });
        await color.focus();
        await page.keyboard.press("Enter");
        await expect(color).toHaveAttribute("aria-pressed", "true");
        const pages = await behind();
        expect(pages.length).toBeGreaterThan(5);
        // The last two show light and dark side by side.
        for (const found of pages.slice(0, -2))
          expect(found, `${look}, ${colorScheme}`).toBe(plain);
        expect(pages.slice(-2)).toEqual([
          "rgb(255, 255, 255)",
          "rgb(22, 24, 23)",
        ]);
        accents.add(
          await hero(page)
            .locator(".remark-prompt-copy")
            .evaluate((button) => getComputedStyle(button).borderTopColor),
        );
      }
    }
    expect(accents.size).toBe(10);
  });

  test("grows on a big screen", async ({ page }) => {
    await page.emulateMedia(still);
    const widths = async (width) => {
      await page.setViewportSize({ width, height: 945 });
      await page.goto("/");
      const sizeOf = async (selector) =>
        (await hero(page).locator(selector).boundingBox()).width;
      return {
        headline: await page
          .locator("h1")
          .evaluate((h1) => Number.parseFloat(getComputedStyle(h1).fontSize)),
        chameleon: await sizeOf("canvas"),
        block: await sizeOf(".machine"),
      };
    };
    const laptop = await widths(1440);
    const big = await widths(1900);
    for (const part of Object.keys(big))
      expect(big[part], part).toBeGreaterThan(laptop[part] * 1.15);
    const frame = await page.locator("#docs .frame").boundingBox();
    expect(frame.width).toBeGreaterThanOrEqual(1400);
    // The first screen still holds all of it.
    await expect(hero(page).locator(".machine")).toBeInViewport({ ratio: 1 });
  });

  test("shows what it promises", async ({ page }) => {
    await page.emulateMedia(still);
    await page.goto("/");
    const safe = page.locator("#safe");
    const block = safe.locator(".remark-prompt").first();
    await expect(block).toContainText(
      "Rename <PROJECT_NAME> to {name}, and update every <title> tag.",
    );
    await block.locator(".remark-prompt-copy").click();
    await expect
      .poll(() => clipboard(page))
      .toBe("Rename <PROJECT_NAME> to {name}, and update every <title> tag.");
    // Measured from the built script, which is all a page loads.
    await expect(safe.locator(".weight")).toHaveText(/^\d\.\d\s*kB$/);
    const { messages } = await unified()
      .use(remarkParse)
      .use(remarkPrompt)
      .use(remarkRehype)
      .use(rehypeStringify)
      .process("```prompt open claude chatgtp\nHello\n```");
    await expect(safe.locator(".log")).toContainText(messages[0].reason);
    await expect(safe.locator(".log")).toContainText("docs/quickstart.md:3");
  });

  test("the download count fills the width", async ({ page }) => {
    await page.emulateMedia(still);
    for (const width of [320, 390, 1366, 1900]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const share = await page.locator(".count strong").evaluate((count) => {
        const text = document.createRange();
        text.selectNodeContents(count);
        return text.getBoundingClientRect().width / count.clientWidth;
      });
      expect(share, `${width}px`).toBeGreaterThan(0.93);
      expect(share, `${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test("shortens the setup prompt, and copies all of it", async ({ page }) => {
    await page.goto("/");
    const block = page.locator("#assistant .remark-prompt");
    await block.getByText("Show all").click();
    await expect(block.getByText("Show less")).toBeVisible();
    await block.locator(".remark-prompt-copy").click();
    await expect
      .poll(() => clipboard(page))
      .toContain("which page has the new block");
  });

  test("fits every width, and has no accessibility violations", async ({
    page,
  }) => {
    test.slow();
    await page.emulateMedia(still);
    for (const colorScheme of ["light", "dark"])
      for (const [width, height] of [
        [320, 568],
        [1366, 768],
        [1900, 945],
        ...sizes,
      ]) {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ width, height });
        await page.goto("/");
        const wide = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(wide, `${width}px`).toBeLessThanOrEqual(0);
        for (const command of await page.locator(".command code").all())
          expect(
            await command.evaluate(
              (node) => node.scrollWidth <= node.offsetWidth,
            ),
            `the whole install command, ${width}px`,
          ).toBe(true);
        if (width === 320 || width === 1366) continue;
        const { violations } = await new AxeBuilder({ page })
          .exclude("iframe")
          .analyze();
        expect(violations, `${colorScheme} ${width}px`).toEqual([]);
      }
    for (const look of ["Leaf", "Blue", "Sun", "Pink", "Night"]) {
      const color = hero(page).getByRole("button", { name: look });
      if ((await color.getAttribute("aria-pressed")) === "false") {
        await color.focus();
        await page.keyboard.press("Enter");
      }
      await expect(color).toHaveAttribute("aria-pressed", "true");
      const { violations } = await new AxeBuilder({ page })
        .exclude("iframe")
        .analyze();
      expect(violations, look).toEqual([]);
    }
  });

  test("works without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(hero(page).locator(".remark-prompt")).toBeVisible();
    await pick(hero(page), "You write");
    await expect(hero(page).locator(".written")).toBeVisible();
    await expect(live(page).locator(".remark-prompt")).toBeVisible();
    for (const host of hosts) {
      await pick(page.locator("#docs"), host);
      const link = page.locator("#docs a:visible", {
        hasText: "Open full site",
      });
      await link.click();
      await expect(page).toHaveURL(`/${host.toLowerCase()}/`);
      await expect(page.locator(".remark-prompt").first()).toBeVisible();
      await page.goBack();
    }
    // Buttons that would do nothing are hidden.
    await expect(page.locator(".needs-js:visible")).toHaveCount(0);
    await context.close();
  });

  test("has a title, description, share image and icon", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/remark-prompt/);
    for (const [selector, attribute] of [
      ['meta[name="description"]', "content"],
      ['meta[property="og:title"]', "content"],
      ['meta[property="og:image"]', "content"],
      ['meta[property="og:image:alt"]', "content"],
      ['link[rel="icon"]', "href"],
    ]) {
      const value = await page.locator(selector).getAttribute(attribute);
      expect(value, selector).toBeTruthy();
      if (!/image"|icon/.test(selector)) continue;
      const file = new URL(value, page.url()).pathname;
      expect((await request.get(file)).ok(), file).toBe(true);
    }
  });
});
