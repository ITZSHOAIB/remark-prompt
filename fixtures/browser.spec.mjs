import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { AxeBuilder } from "@axe-core/playwright";
import { test as base, expect } from "@playwright/test";
import { layouts, promptOptions } from "./options.mjs";
import { groups } from "./pages.mjs";

// Known problems in the hosts' own themes, allowed only where the theme decides:
// code blocks. Fumadocs's Shiki theme has low-contrast colors. Starlight's
// Expressive Code doesn't make a hidden block focusable, and makes each block that
// scrolls sideways a region with no name.
const themed = ".remark-prompt-source, .remark-prompt-preview pre";
const allowed = {
  docusaurus: [],
  starlight: ["scrollable-region-focusable", "landmark-unique"],
  fumadocs: ["color-contrast"],
};
// Where each site keeps the settings the block picks up.
const siteLook = {
  docusaurus: [
    ["--ifm-color-primary", "copy", "borderTopColor"],
    ["--ifm-color-emphasis-300", "block", "borderTopColor"],
    ["--ifm-global-radius", "block", "borderRadius"],
  ],
  // Starlight has no setting for corners.
  starlight: [
    ["--sl-color-text-accent", "copy", "borderTopColor"],
    ["--sl-color-gray-5", "block", "borderTopColor"],
  ],
  fumadocs: [
    ["--color-fd-primary", "copy", "borderTopColor"],
    ["--color-fd-border", "block", "borderTopColor"],
    ["--radius-lg", "block", "borderRadius"],
  ],
};
const { resolve } = createRequire(import.meta.url);
const themes = Object.fromEntries(
  ["card", "line", "minimal", "terminal"].map((name) => [
    name,
    readFileSync(resolve(`remark-prompt/themes/${name}.css`), "utf8"),
  ]),
);
const demoPages = groups.flatMap(({ pages }) =>
  pages.map((id) => (id === "index" ? "" : `${id}/`)),
);
const demoTitles = [
  "Send your first email",
  "API keys",
  "Use a template",
  "Handle bounces",
  "Move to Acme Mail",
  "Errors",
];
const sidebar = {
  docusaurus: ".theme-doc-sidebar-container",
  starlight: "#starlight__sidebar",
  fumadocs: "#nd-sidebar",
};
// Starlight loads a new document for every link.
const clientNavigation = { docusaurus: true, starlight: false, fumadocs: true };

// Docusaurus's code blocks throw this if the window resizes while the page is
// loading, with or without our script.
const docusaurusResizeError =
  "Cannot read properties of null (reading 'scrollWidth')";

const test = base.extend({
  // Never reach a real service, and fail on any uncaught page error.
  page: async ({ page, context, baseURL }, use) => {
    const errors = [];
    page.on("pageerror", (error) => {
      const onDocusaurus = page.url().includes("/docusaurus/");
      if (!(onDocusaurus && error.message === docusaurusResizeError))
        errors.push(error.message);
    });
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
const menuButton = (prompt) =>
  prompt.getByRole("button", { name: "Open in", exact: true });
/** What the browser tells screen readers about an element. */
const announced = async (page, element) => {
  const devtools = await page.context().newCDPSession(page);
  await element.evaluate((node) => {
    window.inspected = node;
  });
  const { result } = await devtools.send("Runtime.evaluate", {
    expression: "window.inspected",
  });
  const { nodes } = await devtools.send("Accessibility.getPartialAXTree", {
    objectId: result.objectId,
    fetchRelatives: false,
  });
  await devtools.detach();
  return nodes[0];
};
// The browser works this out itself, so there is no attribute.
const expanded = async (page, button) => {
  const { properties } = await announced(page, button);
  return properties.find(({ name }) => name === "expanded")?.value.value;
};
const menuList = (prompt) => prompt.locator(".remark-prompt-menu-list");
const more = (prompt) => prompt.locator(".remark-prompt-more > summary");
const tooltip = (page) => page.locator(".remark-prompt-tooltip");
// React reports changes made to the page before it has taken it over.
const reactReady = (page) =>
  page.waitForFunction(() =>
    Object.keys(document.querySelector(".remark-prompt summary")).some((key) =>
      key.startsWith("__react"),
    ),
  );
// Moves the pointer off the button and off the tooltip.
const leave = (page) => page.mouse.move(0, 0);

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
  const radio = (name) => prompt.getByRole("radio", { name });
  await expect(radio("Prompt")).toBeChecked({ checked: view === "preview" });
  await expect(radio("Raw")).toBeChecked({ checked: view === "markdown" });
  expect(await looksSelected(prompt, "Prompt")).toBe(view === "preview");
  expect(await looksSelected(prompt, "Raw")).toBe(view === "markdown");
  await expect(preview(prompt)).toBeVisible({ visible: view === "preview" });
  await expect(source(prompt)).toBeVisible({ visible: view === "markdown" });
};

// Whether two pictures differ by more than the browser's own rounding.
const differs = (page, ...pictures) =>
  page.evaluate(
    async (urls) => {
      const [a, b] = await Promise.all(
        urls.map(async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
          const canvas = document.createElement("canvas");
          Object.assign(canvas, { width: image.width, height: image.height });
          const context = canvas.getContext("2d");
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      return a.some((value, i) => Math.abs(value - b[i]) > 8);
    },
    pictures.map((it) => `data:image/png;base64,${it.toString("base64")}`),
  );

/** The box around what is drawn in `clip`, on a background of one color. */
const drawn = async (page, clip) => {
  const picture = await page.screenshot({ clip, animations: "disabled" });
  return page.evaluate(
    async ([url, { x, y, width }]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      Object.assign(canvas, { width: image.width, height: image.height });
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      const [xs, ys] = [[], []];
      for (let i = 0; i < data.length; i += 4) {
        const apart = [0, 1, 2].map((c) => Math.abs(data[i + c] - data[c]));
        if (Math.max(...apart) < 60) continue;
        xs.push((i / 4) % image.width);
        ys.push(Math.floor(i / 4 / image.width));
      }
      if (!xs.length) return null;
      const scale = image.width / width;
      const least = (all) => all.reduce((a, b) => Math.min(a, b));
      const most = (all) => all.reduce((a, b) => Math.max(a, b)) + 1;
      return {
        left: x + least(xs) / scale,
        top: y + least(ys) / scale,
        bottom: y + most(ys) / scale,
      };
    },
    [`data:image/png;base64,${picture.toString("base64")}`, clip],
  );
};

/** The middle of a label's capital letters, as drawn. */
const middle = async (page, label) => {
  await label.evaluate((node) => {
    node.textContent = "HHH";
  });
  const { x, y, width, height } = await label.boundingBox();
  const clip = { x: x - 1, y: y - 5, width: width + 2, height: height + 10 };
  const { top, bottom } = await drawn(page, clip);
  return (top + bottom) / 2;
};

/** The space around the parts of a block, in pixels. */
const spaces = (prompt) =>
  prompt.evaluate((node) => {
    const box = (it) => it.getBoundingClientRect();
    const find = (name) => node.querySelector(`.remark-prompt-${name}`);
    const block = box(node);
    const title = box(find("title").firstElementChild);
    const buttons = [
      ...node.querySelectorAll(".remark-prompt-actions :is(button, a)"),
    ].filter((it) => it.offsetWidth && !it.closest("[popover]"));
    const rects = buttons.map(box);
    let last = [...node.querySelectorAll(".remark-prompt-preview > *")].at(-1);
    while (last?.lastElementChild?.matches("ul, ol, li, p"))
      last = last.lastElementChild;
    const line = Number.parseFloat(getComputedStyle(node).borderBottomWidth);
    const inside = block.bottom - line;
    return {
      above: title.top - block.top - line,
      between: Math.min(...rects.map((it) => it.top)) - title.bottom,
      belowButtons: inside - Math.max(...rects.map((it) => it.bottom)),
      belowText: last && inside - box(last).bottom,
      side: box(find("body").firstElementChild).left - block.left - line,
      rows: new Set(rects.map((it) => Math.round(it.top))).size,
      sizes: rects.map(({ width, height }) => [width, height]),
      words: buttons.map((it) => {
        const label = it.querySelector(".remark-prompt-label");
        return label.offsetWidth ? label.textContent : "";
      }),
      names: buttons.map((it) => it.ariaLabel),
      tooltips: buttons.map((it) => it.title),
    };
  });

const fits = async (page, host, css = "/**/", route = "") => {
  const checkFit = async (state) => {
    const problems = await page.evaluate(() => {
      const found = [];
      const root = document.documentElement;
      if (root.scrollWidth > root.clientWidth) found.push("page scrolls");
      for (const prompt of document.querySelectorAll(".remark-prompt")) {
        const box = prompt.getBoundingClientRect();
        const title = prompt.querySelector("summary");
        if (title.scrollWidth > title.clientWidth) found.push("title cut");
        const controls = [
          ...prompt.querySelectorAll(
            ".remark-prompt-actions :is(button, a), .remark-prompt-views label",
          ),
        ];
        const a = title.getBoundingClientRect();
        for (const control of controls) {
          const b = control.getBoundingClientRect();
          if (!b.width) continue;
          const name = control.textContent;
          if (b.width < 24 || b.height < 24) found.push(`${name} small`);
          if (b.left < box.left || b.right > box.right)
            found.push(`${name} outside`);
          if (
            b.left < a.right &&
            b.right > a.left &&
            b.top < a.bottom &&
            b.bottom > a.top
          )
            found.push(`${name} covers the title`);
        }
      }
      return found;
    });
    expect(problems, state).toEqual([]);
  };
  for (const width of [1280, 768, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/${host}/${route}`);
    if (host !== "starlight") await reactReady(page);
    await page.addStyleTag({ content: css });
    await checkFit(`${width}px`);
    await page.evaluate(() => {
      document.querySelector(".remark-prompt summary").textContent =
        "A much longer title that goes on until it needs a second line";
    });
    await checkFit(`${width}px, long title`);
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
    });
    await checkFit(`${width}px, right to left`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/${host}/${route}`);
  await page.addStyleTag({
    content: `${css} .remark-prompt { font-size: 200%; }`,
  });
  await checkFit("200% text");
};

// How much of the open view shows and is hidden, in lines of its text.
const shownLines = (prompt) =>
  prompt.evaluate((node) => {
    const view = [
      ...node.querySelectorAll(".remark-prompt-preview, .remark-prompt-source"),
    ].find((it) => it.clientHeight);
    const line = Number.parseFloat(getComputedStyle(view).lineHeight);
    return {
      shown: view.clientHeight / line,
      hidden: (view.scrollHeight - view.clientHeight) / line,
    };
  });

const isShortened = async (prompt, state) => {
  await expect(more(prompt), state).toBeVisible();
  await expect(more(prompt), state).toHaveText("Show all", {
    useInnerText: true,
  });
  const { shown, hidden } = await shownLines(prompt);
  expect(shown, state).toBeGreaterThan(11.5);
  expect(shown, state).toBeLessThan(13);
  expect(hidden, state).toBeGreaterThan(5);
};
const isWhole = async (prompt, state) =>
  expect((await shownLines(prompt)).hidden, state).toBeLessThan(0.1);

// Compares the first lines with the same lines when nothing is cut off.
const cutsNoSides = async (page, prompt) => {
  await more(prompt).scrollIntoViewIfNeeded();
  const { x, y, width } = await prompt.boundingBox();
  const { y: top } = await preview(prompt).boundingBox();
  const clip = { x: x - 12, y, width: width + 24, height: top - y + 150 };
  await expect(async () => {
    const shown = await page.screenshot({ clip, animations: "disabled" });
    const loose = await page.addStyleTag({
      content:
        ".remark-prompt, .remark-prompt-long { overflow: visible !important; }",
    });
    const whole = await page.screenshot({ clip, animations: "disabled" });
    await loose.evaluate((node) => node.remove());
    expect(await differs(page, shown, whole)).toBe(false);
  }).toPass({ timeout: 5000 });
};

const isAccessible = async (page, host, routes, css = "/**/") => {
  const scan = async (state) => {
    const { violations } = await new AxeBuilder({ page })
      .include(".remark-prompt")
      .analyze();
    const problems = [];
    for (const { id, help, nodes } of violations)
      for (const { target, html, any } of nodes) {
        const isIn = (path, where) =>
          page
            .locator(path.join(" "))
            .first()
            .evaluate((node, parent) => !!node.closest(parent), where);
        // Axe takes the hidden part of a long prompt for the background of what
        // comes after it.
        const behind = await Promise.all(
          any
            .flatMap((check) => check.relatedNodes ?? [])
            .map((node) => isIn(node.target, ".remark-prompt-long")),
        );
        if (
          id === "color-contrast" &&
          behind.includes(true) &&
          !(await isIn(target, ".remark-prompt-long"))
        )
          continue;
        const isThemed = await isIn(target, themed);
        if (!(isThemed && allowed[host].includes(id)))
          problems.push(`${state}: ${id}: ${help}: ${html}`);
      }
    expect(problems).toEqual([]);
  };

  // Colors that are still fading would fail.
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of routes) {
    await page.goto(`/${host}/${route}`);
    await page.addStyleTag({ content: css });
    await expect(page.locator(".remark-prompt").first()).toBeVisible();
    await scan("as loaded");
    for (const prompt of await page.locator(".remark-prompt").all()) {
      const body = prompt.locator(".remark-prompt-body");
      if (await body.isHidden())
        await prompt.locator(".remark-prompt-title").click();
      await expect(body).toBeVisible();
    }
    await scan("expanded");
    const switches = await page.locator(".remark-prompt-views").all();
    for (const views of switches) await views.locator("label").nth(1).click();
    if (switches.length) await scan("the other view");
    const [first] = await page.locator(".remark-prompt").all();
    await first.locator(".remark-prompt-copy").click();
    await expect(status(first)).toHaveText(/Prompt copied\.|提示词已复制。/);
    await scan("after copying");
    const menu = page.locator(".remark-prompt").getByRole("button", {
      name: /^(Open in|打开方式)$/,
    });
    if (await menu.count()) {
      await menu.click();
      await scan("menu open");
    }
  }
};

// Nextra does this, with Tailwind. Any rule of ours outside a layer beats it.
test("keeps the space a site gives its lists in a CSS layer", async ({
  page,
}) => {
  const styles = readFileSync(resolve("remark-prompt/styles.css"), "utf8");
  for (const [name, css] of Object.entries({ default: "", ...themes })) {
    await page.setContent(`
      <style>@layer site { ul { margin-inline-start: 24px; padding: 0; } }</style>
      <style>${styles}</style><style>${css}</style>
      <div class="remark-prompt"><div class="remark-prompt-body">
        <div class="remark-prompt-preview"><ul><li>First</li></ul></div>
      </div></div>`);
    const space = await page.locator("li").evaluate((item) => {
      const preview = item.closest(".remark-prompt-preview");
      return (
        item.getBoundingClientRect().left - preview.getBoundingClientRect().left
      );
    });
    expect(space, name).toBeGreaterThanOrEqual(24);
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
    test("reads as finished docs, from the first page to the last", async ({
      page,
    }) => {
      await page.goto(`/${host}/`);
      const menu = page.locator(sidebar[host]);
      for (const { label } of groups)
        await expect(menu.getByText(label, { exact: true })).toBeVisible();
      const links = (await menu.getByRole("link").allTextContents())
        .map((name) => name.trim())
        .filter((name) => demoTitles.includes(name));
      expect(links).toEqual(demoTitles);
      for (const [i, title] of demoTitles.entries()) {
        await expect(page).toHaveURL(`/${host}/${demoPages[i]}`);
        await expect(page.locator("h1")).toHaveText(title);
        const logo = page.locator('img[src*="logo"]:visible').first();
        await expect(logo).toBeVisible();
        expect(await logo.evaluate((image) => image.naturalWidth)).not.toBe(0);
        // The last link with the next page's name is the one under the text.
        const next = page.locator("a:visible", { hasText: demoTitles[i + 1] });
        if (demoTitles[i + 1]) await next.last().click();
      }
    });

    test("shows the first prompt at once, and no page scrolls sideways", async ({
      page,
    }) => {
      for (const [width, height] of [
        [1280, 800],
        [390, 844],
      ]) {
        await page.setViewportSize({ width, height });
        await page.goto(`/${host}/`);
        const prompt = block(page, "Add a welcome email");
        const { y } = await prompt.boundingBox();
        // The title and the buttons, not only the top edge.
        expect(y + 90, `${width}px`).toBeLessThan(height);
        const notice = page.getByText("Acme Mail is a made-up product").first();
        const above = await notice.boundingBox();
        expect(above.y + above.height).toBeLessThan(y);
        expect(y - above.y - above.height).toBeLessThan(70);
      }
      await page.setViewportSize({ width: 320, height: 800 });
      for (const route of demoPages) {
        await page.goto(`/${host}/${route}`);
        const extra = await page.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          return scrollWidth - clientWidth;
        });
        expect(extra, route).toBe(0);
      }
    });

    test("shows each kind of prompt somewhere in the docs", async ({
      page,
    }) => {
      await page.goto(`/${host}/api-keys/`);
      await expect(preview(page.locator(".remark-prompt"))).toBeHidden();
      await page.goto(`/${host}/templates/`);
      await expect(menuButton(page)).toBeVisible();
      await page.goto(`/${host}/move/`);
      await isShortened(page.locator(".remark-prompt"), "the long prompt");
      await page.goto(`/${host}/errors/`);
      await expect(copyAndOpen(page, "Gemini")).toBeVisible();
    });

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
      await viewLabel(prompt, "Raw").click();
      await checkViews(prompt, "markdown");
      await prompt.getByRole("radio", { name: "Raw" }).press("ArrowLeft");
      await checkViews(prompt, "preview");
      await prompt.getByRole("radio", { name: "Prompt" }).press("ArrowRight");
      await checkViews(prompt, "markdown");
    });

    test("looks like the site, and can be changed", async ({ page }) => {
      await page.goto(`/${host}/`);
      const prompt = block(page, "Add a welcome email");
      const copy = prompt.locator(".remark-prompt-copy");
      const style = (locator, name) =>
        locator.evaluate((node, key) => getComputedStyle(node)[key], name);
      const setOnSite = (name, value) =>
        page.evaluate(
          ([key, set]) => document.documentElement.style.setProperty(key, set),
          [name, value],
        );

      // The site's own accent, border and corners.
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const [variable, node, property] of siteLook[host]) {
        const value = property === "borderRadius" ? "13px" : "rgb(1, 2, 3)";
        await setOnSite(variable, value);
        const target = node === "copy" ? copy : prompt;
        expect(await style(target, property), variable).toContain(
          property === "borderRadius" ? value : "1, 2, 3",
        );
      }

      // Our variables win over the site's.
      await setOnSite("--remark-prompt-accent", "rgb(4, 5, 6)");
      await setOnSite("--remark-prompt-border", "rgb(7, 8, 9)");
      await setOnSite("--remark-prompt-radius", "3px");
      expect(await style(copy, "borderTopColor")).toBe("rgb(4, 5, 6)");
      expect(await style(prompt, "borderTopColor")).toBe("rgb(7, 8, 9)");
      expect(await style(prompt, "borderRadius")).toBe("3px");
    });

    test("fits narrow screens, large text and right-to-left", async ({
      page,
    }) => {
      await fits(page, host);
    });

    test("wraps a long link or name inside the block", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`/${host}/`);
      if (host !== "starlight") await reactReady(page);
      const outside = await preview(
        block(page, "Add a welcome email"),
      ).evaluate((node) =>
        ["a", "code"].map((name) => {
          const line = document.createElement("p");
          const long = document.createElement(name);
          long.textContent = `https://example.com/${"long".repeat(20)}.md`;
          line.append(long);
          node.append(line);
          const { right } = node.getBoundingClientRect();
          return long.getBoundingClientRect().right > right + 0.5;
        }),
      );
      expect(outside).toEqual([false, false]);
    });

    test.describe("up close", () => {
      test.use({ deviceScaleFactor: 4, reducedMotion: "reduce" });

      test("lines up the title and the buttons in any font", async ({
        page,
      }) => {
        await page.goto(`/${host}/fences/`);
        if (host !== "starlight") await reactReady(page);
        const prompt = block(page, "Keep the zero-width");
        // On a whole pixel. Near half of one, the browser may draw the title's
        // letters rounded up and the button's rounded down.
        await prompt.evaluate((node) => {
          const { top } = node.getBoundingClientRect();
          node.style.position = "relative";
          node.style.top = `${Math.ceil(top) - top}px`;
        });
        for (const font of ["", "Arial", "Georgia", "Verdana", "Courier New"]) {
          await page.evaluate((name) => {
            const { style } = document.documentElement;
            style.setProperty("--remark-prompt-font", name || null);
          }, font);
          const [title, copy] = [
            await middle(page, prompt.locator("summary > span").first()),
            await middle(
              page,
              prompt.locator(".remark-prompt-copy > span + *"),
            ),
          ];
          expect(Math.abs(title - copy), font || "the site's").toBeLessThan(
            0.51,
          );
        }
      });

      test("keeps bullets and numbers in line with the text", async ({
        page,
      }) => {
        for (const width of [1280, 390]) {
          await page.setViewportSize({ width, height: 1000 });
          await page.goto(`/${host}/`);
          const prompt = block(page, "Add a welcome email");
          const { x, y, height } = await preview(prompt).boundingBox();
          await page.evaluate((top) => window.scrollBy(0, top - 100), y);
          const clip = { x: x - 12, y: 100, width: 11.5, height };
          expect(await drawn(page, clip), `${width}px`).toBeNull();
        }
      });

      test("lines up the arrow with the text below", async ({ page }) => {
        await page.goto(`/${host}/`);
        if (host !== "starlight") await reactReady(page);
        const prompt = block(page, "Add a welcome email");
        const label = prompt.locator("summary > span").first();
        const text = await preview(prompt).boundingBox();
        const starts = [];
        for (const state of ["open", "closed"]) {
          const { x, y, height } = await label.boundingBox();
          starts.push(x);
          const left = text.x - 8;
          const clip = { x: left, y, width: x - left - 1, height };
          const arrow = await drawn(page, clip);
          expect(Math.abs(arrow.left - text.x), state).toBeLessThan(1);
          await label.click();
          await leave(page);
        }
        expect(starts[0]).toBe(starts[1]);
      });
    });

    test("spaces the title, the buttons and the text evenly", async ({
      page,
    }) => {
      for (const width of [1280, 390, 320]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${host}/`);
        const four = await spaces(block(page, "Add a welcome email"));
        const state = `${width}px`;
        expect(four.rows, state).toBe(1);
        expect(four.words, state).toEqual(
          width === 1280
            ? ["Copy", "Claude", "ChatGPT", "Cursor"]
            : ["Copy", "", "", ""],
        );
        expect(four.names.slice(1)).toEqual([
          "Open in Claude",
          "Open in ChatGPT",
          "Open in Cursor",
        ]);
        expect(four.tooltips.slice(1)).toEqual(four.names.slice(1));
        // In a row of their own on a phone.
        if (width < 1280) {
          expect(four.between, state).toBeGreaterThan(0);
          expect(Math.abs(four.between - four.above), state).toBeLessThan(2);
        }

        await page.goto(`/${host}/fences/`);
        const { belowText, side } = await spaces(block(page, "Add an example"));
        expect(Math.abs(belowText - side), `${state}, a list`).toBeLessThan(2);
        await page.goto(`/${host}/prompt-only/`);
        const bar = await spaces(block(page, "Explain"));
        expect(Math.abs(bar.belowButtons - bar.side), state).toBeLessThan(2);
      }
    });

    test("keeps the text of a button without a logo on a phone", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto(`/${host}/`);
      const prompt = block(page, "Add a welcome email");
      await prompt
        .locator("[data-service=chatgpt] .remark-prompt-icon")
        .evaluate((icon) => icon.remove());
      expect((await spaces(prompt)).words).toEqual(["Copy", "", "ChatGPT", ""]);
    });

    test("gives the switch the same size on every site", async ({ page }) => {
      await page.goto(`/${host}/`);
      const label = viewLabel(block(page, "Add a welcome email"), "Raw");
      await label.hover();
      expect((await label.boundingBox()).height).toBeCloseTo(27.6, 0);
      await expect(label).not.toHaveCSS("border-radius", "0px");
    });

    test.describe("on a touch screen", () => {
      test.use({ hasTouch: true, isMobile: true });

      test("has buttons big enough to tap, in one row", async ({ page }) => {
        for (const width of [390, 320]) {
          await page.setViewportSize({ width, height: 800 });
          await page.goto(`/${host}/`);
          const four = await spaces(block(page, "Add a welcome email"));
          expect(four.rows, `${width}px`).toBe(1);
          expect(Math.abs(four.between - four.above)).toBeLessThan(2);
          for (const size of four.sizes)
            expect(Math.min(...size), `${width}px`).toBeGreaterThanOrEqual(40);
        }
      });
    });

    test("imports a theme from the site's own CSS", async ({ page }) => {
      // Each site imports Card, but only for print, so the demo keeps its look.
      await page.goto(`/${host}/`);
      const prompt = block(page, "Add a welcome email");
      await expect(prompt).not.toHaveCSS("border-radius", "16px");
      await page.emulateMedia({ media: "print" });
      await expect(prompt).toHaveCSS("border-radius", "16px");
    });

    test("shortens a long prompt, in both views", async ({ page }) => {
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${host}/long/`);
        for (const [start, prompt, raw] of [
          ["Move my app", true, true],
          ["Explain this function", true, true],
          ["- Item", true, false],
          ["- Check", false, false],
          ["- Rule", width === 390, false],
        ]) {
          const one = block(page, start);
          for (const [view, long] of [
            ["Prompt", prompt],
            ["Raw", raw],
          ]) {
            const state = `${width}px, ${start}, ${view}`;
            await viewLabel(one, view).click();
            if (long) await isShortened(one, state);
            else {
              await expect(more(one), state).toBeHidden();
              await isWhole(one, state);
            }
          }
        }
        // One very long paragraph, which starts closed.
        await page.goto(`/${host}/fences/`);
        const paragraph = block(page, "Repeat this sentence.");
        await expect(more(paragraph)).toBeHidden();
        await paragraph.locator("summary").first().click();
        await isShortened(paragraph, `${width}px, paragraph`);
      }
    });

    test("shows all of a long prompt, and less again", async ({ page }) => {
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${host}/long/`);
        const prompt = block(page, "Move my app");
        const button = more(prompt);
        const box = await button.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(24);
        expect(await expanded(page, button)).toBe(false);
        await button.click();
        await expect(button).toHaveText("Show less", { useInnerText: true });
        expect(await expanded(page, button)).toBe(true);
        await isWhole(prompt, "after Show all");
        // Another view stays open, and both close together.
        await viewLabel(prompt, "Raw").click();
        await isWhole(prompt, "Raw, after Show all");
        await viewLabel(prompt, "Prompt").click();
        await isWhole(prompt, "back in Prompt");

        // The button stays under the pointer, so the block stays in view.
        await button.scrollIntoViewIfNeeded();
        const before = await button.boundingBox();
        await button.click();
        await isShortened(prompt, "after Show less");
        await page.waitForTimeout(300);
        const after = await button.boundingBox();
        expect(Math.abs(after.y - before.y), `${width}px`).toBeLessThan(2);
        await expect(button).toBeInViewport({ ratio: 1 });

        await button.press("Enter");
        await isWhole(prompt, "by keyboard");
        await button.press("Enter");
        await isShortened(prompt, "by keyboard");
        await expect(button).toBeFocused();
      }
    });

    test("uses all of a long prompt when shortened", async ({ page }) => {
      await page.goto(`/${host}/long/`);
      const prompt = block(page, "Move my app");
      await copies(page, prompt);
      expect(await clipboard(page)).toContain("xylophone");
      await openedBy(page, copyAndOpen(prompt, "Gemini"));
      await expect.poll(() => clipboard(page)).toContain("xylophone");
      // Nothing is hidden from screen readers.
      await expect(preview(prompt)).toMatchAriaSnapshot(
        "- paragraph: /last word is xylophone/",
      );
    });

    test("shows the hidden part to Tab, page search and print", async ({
      page,
    }) => {
      await page.goto(`/${host}/long/`);
      const prompt = block(page, "Move my app");
      const link = prompt.getByRole("link", { name: "style guide" });
      await prompt.getByRole("radio", { name: "Prompt" }).focus();
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(link).toBeInViewport({ ratio: 1 });
      await isWhole(prompt, "focused inside");

      await page.goto(`/${host}/long/`);
      await isShortened(prompt, "before searching");
      // As the browser's own search does: select the word, then scroll to it.
      await page.evaluate(() => {
        window.find("xylophone");
        const word = window.getSelection().anchorNode.parentElement;
        word.scrollIntoView({ block: "center", behavior: "instant" });
      });
      await expect(more(prompt)).toHaveText("Show less", {
        useInnerText: true,
      });
      await isWhole(prompt, "after searching");
      await expect(
        preview(prompt).getByText("The last word is"),
      ).toBeInViewport();

      await page.goto(`/${host}/long/`);
      await page.emulateMedia({ media: "print" });
      await expect(more(prompt)).toBeHidden();
      await isWhole(prompt, "printed");
    });

    test("marks where a long prompt stops, and cuts no sides", async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const css of ["/**/", ...Object.values(themes)])
        for (const dir of ["ltr", "rtl"]) {
          await page.goto(`/${host}/long/`);
          await page.addStyleTag({ content: css });
          await page.evaluate((value) => {
            document.documentElement.dir = value;
          }, dir);
          await cutsNoSides(page, block(page, "- Item"));
        }
      const view = preview(block(page, "- Item"));
      await expect(view).toHaveCSS("mask-image", /gradient/);
      await expect(view).toHaveCSS("border-bottom-width", "0px");
      await page.emulateMedia({ forcedColors: "active" });
      await expect(view).toHaveCSS("mask-image", "none");
      await expect(view).toHaveCSS("border-bottom-width", "1px");
    });

    for (const [name, css] of Object.entries(themes)) {
      test.describe(`with the ${name} theme`, () => {
        test("lets the site's settings win", async ({ page }) => {
          const settings = `{
            --remark-prompt-radius: 7px;
            --remark-prompt-button-radius: 5px;
            --remark-prompt-header-background: rgb(1, 2, 3);
          }`;
          for (const where of [":root", ".remark-prompt"])
            for (const themeLast of [true, false]) {
              await page.goto(`/${host}/`);
              const sheets = [css, `${where} ${settings}`];
              if (themeLast) sheets.reverse();
              for (const content of sheets) await page.addStyleTag({ content });
              const prompt = block(page, "Add a welcome email");
              await expect(prompt).toHaveCSS("border-radius", "7px");
              await expect(prompt.locator(".remark-prompt-copy")).toHaveCSS(
                "border-radius",
                "5px",
              );
              await expect(prompt.locator("summary")).toHaveCSS(
                "background-color",
                "rgb(1, 2, 3)",
              );
            }
        });

        test("follows the site's colors and modes", async ({ page }) => {
          const look = async (colorScheme) => {
            await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
            await page.goto(`/${host}/`);
            await page.addStyleTag({ content: css });
            return block(page, "Add a welcome email")
              .locator(".remark-prompt-copy")
              .evaluate((copy) => {
                const { color, backgroundColor } = getComputedStyle(copy);
                return [color, backgroundColor];
              });
          };
          const [light, dark] = [await look("light"), await look("dark")];
          expect(light[0]).not.toBe(dark[0]);
          // Docusaurus's accent, and so the others' tint, is the same in both.
          if (["card", "terminal"].includes(name))
            expect(light[1]).not.toBe(dark[1]);
          await page.evaluate(
            (key) =>
              document.documentElement.style.setProperty(key, "rgb(1, 2, 3)"),
            siteLook[host][0][0],
          );
          const prompt = block(page, "Add a welcome email");
          await expect(prompt.locator(".remark-prompt-copy")).toHaveCSS(
            "border-top-color",
            "rgb(1, 2, 3)",
          );
          const line = await prompt.evaluate((node) => {
            const { borderLeftColor, borderLeftWidth } = getComputedStyle(
              node,
              "::before",
            );
            return [borderLeftWidth, borderLeftColor];
          });
          if (name === "line") expect(line).toEqual(["3px", "rgb(1, 2, 3)"]);
          else expect(line[0]).toBe("0px");
        });

        test("cuts nothing off", async ({ page }) => {
          await page.emulateMedia({ reducedMotion: "reduce" });
          for (const dir of ["ltr", "rtl"]) {
            await page.goto(`/${host}/`);
            if (host !== "starlight") await reactReady(page);
            await page.addStyleTag({ content: css });
            await page.evaluate((value) => {
              document.documentElement.dir = value;
            }, dir);
            const prompt = block(page, "Add a welcome email");
            const { x, y, width, height } = await prompt.boundingBox();
            const picture = () =>
              page.screenshot({
                fullPage: true,
                animations: "disabled",
                clip: {
                  x: x - 12,
                  y: y - 12,
                  width: width + 24,
                  height: height + 24,
                },
              });
            const states = [
              ["at rest", () => {}],
              ["switch", () => prompt.locator("summary").press("Tab")],
              ["first button", () => page.keyboard.press("Tab")],
              [
                "last button",
                async () => {
                  const buttons = prompt.locator(
                    ".remark-prompt-actions > * button, .remark-prompt-actions > button",
                  );
                  for (let i = 1; i < (await buttons.count()); i++)
                    await page.keyboard.press("Tab");
                },
              ],
            ];
            for (const [state, act] of states) {
              await act();
              // Again if focus or scrolling was still settling.
              await expect(async () => {
                const shown = await picture();
                await prompt.evaluate((node) => {
                  node.style.overflow = "visible";
                });
                const whole = await picture();
                await prompt.evaluate((node) => {
                  node.style.overflow = "";
                });
                expect(await differs(page, shown, whole)).toBe(false);
              }, `${dir}, ${state}`).toPass({ timeout: 5000 });
            }
          }
        });

        test("has a menu and a tooltip that match", async ({ page }) => {
          await page.goto(`/${host}/fences/`);
          await page.addStyleTag({ content: css });
          const read = (locator) =>
            locator.evaluate((node) => {
              const { borderRadius, fontFamily, backgroundColor, color } =
                getComputedStyle(node);
              return { borderRadius, fontFamily, backgroundColor, color };
            });
          const prompt = block(page, "Pick a service");
          const [box, title] = [
            await read(prompt),
            await read(prompt.locator("summary")),
          ];
          await menuButton(prompt).click();
          const list = await read(menuList(prompt));
          expect(list.borderRadius).toBe(box.borderRadius);
          expect(list.fontFamily).toBe(title.fontFamily);
          await page.keyboard.press("Escape");
          await service(prompt, "Fixture assistant").first().hover();
          const tip = await read(tooltip(page));
          expect(tip.borderRadius).toBe(name === "card" ? "8px" : "0px");
          expect(tip.fontFamily).toBe(title.fontFamily);
          expect(tip.color).toBe(list.backgroundColor);
          expect(tip.backgroundColor).toBe(list.color);
        });

        test("fits narrow screens, large text and right-to-left", async ({
          page,
        }) => {
          await fits(page, host, css);
        });

        for (const colorScheme of ["light", "dark"])
          test(`has no accessibility violations in ${colorScheme} mode`, async ({
            page,
          }) => {
            // Or it measures colors while they still change to the theme's.
            await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
            await isAccessible(page, host, ["fences/", "long/"], css);
          });
      });
    }

    test("copies the exact text of every prompt", async ({ page }) => {
      for (const [route, count] of [
        ["", 1],
        ["errors/", 1],
        ["markdown/", 2],
        ["fences/", 6],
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

    test("announces a service's button without its form", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Pick a service");
      await menuButton(prompt).click();
      await expect(menuList(prompt)).toBeVisible();
      const forms = prompt.locator("form");
      expect(await forms.count()).toBeGreaterThan(1);
      for (const form of await forms.all()) {
        expect((await announced(page, form)).ignored).toBe(true);
        const button = await announced(page, form.locator("button"));
        expect(button.role.value).toBe("button");
        expect(button.name.value).toMatch(/^Open in ./);
      }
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
        "Couldn't copy the prompt. Select and copy it from the Raw view.",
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

    test("opens a menu by mouse and keyboard, and closes it", async ({
      page,
    }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Pick a service");
      const button = menuButton(prompt);
      const list = menuList(prompt);
      await expect(list).toBeHidden();
      await button.click();
      await expect(list).toBeVisible();
      expect(await expanded(page, button)).toBe(true);
      await page.locator("h1").first().click();
      await expect(list).toBeHidden();
      expect(await expanded(page, button)).toBe(false);

      await button.press("Enter");
      await expect(list).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(service(prompt, "Claude")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(list).toBeHidden();
      await expect(button).toBeFocused();

      for (const [control, start] of [
        [service(list, "Claude"), "https://claude.ai/new?q=Pick"],
        [copyAndOpen(list, "Gemini"), "https://gemini.google.com/app"],
        [
          list.getByRole("link", { name: "Open in Fixture link" }),
          "https://assistant.example/#prompt=Pick",
        ],
      ]) {
        await button.click();
        expect((await openedBy(page, control)).href).toContain(start);
        await expect(list).toBeHidden();
      }
      await expect(status(prompt)).toHaveText(
        "Prompt copied. Paste it into Gemini.",
      );
    });

    test("keeps the menu beside its button and on the screen", async ({
      page,
    }) => {
      for (const width of [1280, 320])
        for (const dir of ["ltr", "rtl"]) {
          const state = `${width}px ${dir}`;
          await page.setViewportSize({ width, height: 700 });
          await page.goto(`/${host}/fences/`);
          await page.evaluate((value) => {
            document.documentElement.dir = value;
          }, dir);
          const prompt = block(page, "Pick a service");
          await menuButton(prompt).click();
          const list = await menuList(prompt).boundingBox();
          const button = await menuButton(prompt).boundingBox();
          expect(list.x, state).toBeGreaterThanOrEqual(0);
          expect(list.x + list.width, state).toBeLessThanOrEqual(width);
          expect(list.y, state).toBeGreaterThanOrEqual(0);
          expect(list.y + list.height, state).toBeLessThanOrEqual(700);
          const below = list.y - (button.y + button.height);
          const above = button.y - (list.y + list.height);
          expect(Math.max(below, above), state).toBeGreaterThanOrEqual(0);
          expect(Math.max(below, above), state).toBeLessThan(12);
        }
    });

    test("shows the logos of what is in the menu", async ({ page }) => {
      await page.goto(`/${host}/templates/`);
      const prompt = page.locator(".remark-prompt");
      // Also when its words are hidden, this is the button's name.
      const button = menuButton(prompt);
      const logos = button.locator(".remark-prompt-icon");
      const words = button.locator(".remark-prompt-menu-text");
      for (const colorScheme of ["light", "dark"])
        for (const forcedColors of ["none", "active"]) {
          await page.emulateMedia({ colorScheme, forcedColors });
          await expect(logos).toHaveCount(3);
          const looks = await logos.evaluateAll((all) =>
            all.map((node) => {
              const { maskImage, backgroundImage, backgroundColor } =
                getComputedStyle(node);
              const behind = getComputedStyle(node.parentElement);
              const middle = (element) => {
                const { left, width } = element.getBoundingClientRect();
                return left + width / 2;
              };
              return {
                offCenter: Math.abs(middle(node) - middle(node.parentElement)),
                image: maskImage === "none" ? backgroundImage : maskImage,
                visible:
                  maskImage === "none" ||
                  backgroundColor !== behind.backgroundColor,
              };
            }),
          );
          expect(new Set(looks.map(({ image }) => image)).size).toBe(3);
          for (const { image, visible, offCenter } of looks) {
            expect(offCenter).toBeLessThan(0.5);
            expect(image).toContain("url(");
            expect(visible, `${colorScheme} ${forcedColors}`).toBe(true);
          }
        }
      // Each circle covers the end of the logo before it.
      const onTop = await logos.evaluateAll((all) => {
        all[0].scrollIntoView({ block: "center" });
        return all.slice(0, -1).map((node, i) => {
          const next = all[i + 1].parentElement;
          const { top, height } = node.getBoundingClientRect();
          const { left } = next.getBoundingClientRect();
          const shown = document.elementFromPoint(left + 1, top + height / 2);
          return next.contains(shown);
        });
      });
      expect(onTop).toEqual([true, true]);
      const width = async () => (await words.boundingBox()).width;
      await page.setViewportSize({ width: 1280, height: 800 });
      expect(await width()).toBeGreaterThan(20);
      // On a phone, Copy, Claude and the menu share a row.
      await page.setViewportSize({ width: 390, height: 800 });
      expect(await width()).toBeLessThanOrEqual(1);
      await expect(button).toBeVisible();
      const rows = () =>
        prompt
          .locator(".remark-prompt-actions > :is(button, form)")
          .evaluateAll((all) => {
            const middles = all.map((node) => {
              const { top, height } = node.getBoundingClientRect();
              return top + height / 2;
            });
            const apart = Math.max(...middles) - Math.min(...middles);
            return { buttons: all.length, oneRow: apart <= 1 };
          });
      // Fumadocs animates its layout when the window changes.
      await expect.poll(rows).toEqual({ buttons: 3, oneRow: true });
    });

    test("counts the rest of the menu, also right to left", async ({
      page,
    }) => {
      await page.goto(`/${host}/fences/`);
      if (host !== "starlight") await reactReady(page);
      const button = menuButton(block(page, "Pick a service"));
      const count = button.getByText("+1", { exact: true });
      for (const dir of ["ltr", "rtl"]) {
        const { plus, one, overlaps } = await count.evaluate((node, value) => {
          for (const element of [
            document.documentElement,
            node.closest(".remark-prompt"),
          ])
            element.dir = value;
          const at = (index) => {
            const range = document.createRange();
            range.setStart(node.firstChild, index);
            range.setEnd(node.firstChild, index + 1);
            return range.getBoundingClientRect().left;
          };
          const before = node.previousElementSibling.getBoundingClientRect();
          const own = node.getBoundingClientRect();
          return {
            plus: at(0),
            one: at(1),
            overlaps:
              Math.min(own.right, before.right) -
              Math.max(own.left, before.left),
          };
        }, dir);
        expect(plus, `${dir}: + comes first`).toBeLessThan(one);
        // Docusaurus builds left and right into the CSS of each language.
        if (dir === "ltr" || host !== "docusaurus")
          expect(overlaps, dir).toBeGreaterThan(2);
      }
    });

    test("shows icons in the text color, or their own", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Pick a service");
      const button = service(prompt, "Fixture assistant").first();
      const look = (locator) =>
        locator.locator(".remark-prompt-icon").evaluate((node) => {
          const { backgroundColor, maskImage, width, height } =
            getComputedStyle(node);
          const { color } = getComputedStyle(node.parentElement);
          return {
            sameColor: backgroundColor === color,
            masked: maskImage.startsWith("url("),
            size: [width, height].map((side) => Number.parseFloat(side)),
          };
        });
      for (const forcedColors of ["none", "active"]) {
        await page.emulateMedia({ forcedColors });
        const icon = await look(button);
        expect(icon.sameColor, forcedColors).toBe(true);
        expect(icon.masked).toBe(true);
        expect(Math.min(...icon.size)).toBeGreaterThanOrEqual(14);
      }
      // Only the icon, but still named and big enough.
      expect((await button.textContent()).trim()).toBe("");
      const box = await button.boundingBox();
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);

      await menuButton(prompt).click();
      const link = menuList(prompt).getByRole("link");
      await expect(link).toHaveText("Fixture link");
      expect((await look(link)).masked).toBe(false);
    });

    test("names a button in a tooltip, by mouse", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const button = service(block(page, "Send this"), "Fixture assistant");
      const gemini = copyAndOpen(block(page, "Compare a&b"), "Gemini");
      const tip = tooltip(page);
      await button.hover();
      await expect(tip).toHaveText("Open in Fixture assistant");
      await expect(tip).toBeVisible();
      // Not the browser's own as well, nor a second name for screen readers.
      await expect(button).not.toHaveAttribute("title");
      await expect(tip).toHaveAttribute("aria-hidden", "true");
      await expect(button).toHaveAccessibleName("Open in Fixture assistant");

      // It stays under the pointer.
      const box = await tip.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
        steps: 5,
      });
      await page.waitForTimeout(500);
      await expect(tip).toBeVisible();
      await leave(page);
      await expect(tip).toBeHidden();

      await gemini.hover();
      await expect(tip).toHaveText("Copy the prompt and open Gemini");
      await page.keyboard.press("Escape");
      await expect(tip).toBeHidden();
      // Closed until the pointer comes back, even if it moves on the button.
      const { x, y, width } = await gemini.boundingBox();
      await page.mouse.move(x + width - 6, y + 6, { steps: 5 });
      await page.waitForTimeout(300);
      await expect(tip).toBeHidden();
      await leave(page);
      await gemini.hover();
      await expect(tip).toBeVisible();
      await openedBy(page, gemini);
      await expect(tip).toBeHidden();

      await leave(page);
      await button.hover();
      await expect(tip).toBeVisible();
      await page.mouse.wheel(0, 40);
      await expect(tip).toBeHidden();
    });

    test("names a button in a tooltip, by keyboard", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 400 });
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Send this");
      const button = service(prompt, "Fixture assistant");
      const tip = tooltip(page);
      // Out of view, so that focusing it scrolls the page.
      await prompt.locator(".remark-prompt-copy").evaluate((node) => {
        node.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "instant" });
      });
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      await page.waitForTimeout(500);
      await expect(button).toBeInViewport();
      await expect(tip).toHaveText("Open in Fixture assistant");
      await expect(tip).toBeInViewport({ ratio: 1 });
      const gap = async () => {
        const [a, b] = [await tip.boundingBox(), await button.boundingBox()];
        return Math.max(b.y - a.y - a.height, a.y - b.y - b.height);
      };
      expect(await gap()).toBeGreaterThanOrEqual(0);
      expect(await gap()).toBeLessThan(12);
      // The pointer passing over doesn't take it away.
      await button.hover();
      await leave(page);
      await page.waitForTimeout(300);
      await expect(tip).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(tip).toBeHidden();
      await expect(button).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(tip).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(tip).toBeHidden();
    });

    test("leaves the menu and touch to the browser", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      const prompt = block(page, "Pick a service");
      await menuButton(prompt).click();
      const item = copyAndOpen(menuList(prompt), "Gemini");
      await item.hover();
      await page.waitForTimeout(200);
      await expect(tooltip(page)).toBeHidden();
      await expect(item).toHaveAttribute("title");
      // Showing one doesn't close an open menu.
      const button = service(prompt, "Fixture assistant").first();
      await button.dispatchEvent("pointerover", { pointerType: "touch" });
      await expect(tooltip(page)).toBeHidden();
      await button.dispatchEvent("pointerover", { pointerType: "mouse" });
      await expect(tooltip(page)).toBeVisible();
      await expect(menuList(prompt)).toBeVisible();
    });

    test("keeps the tooltip whole, beside its button", async ({ page }) => {
      for (const [width, dir, size] of [
        [1280, "ltr", 100],
        [1280, "rtl", 100],
        [320, "ltr", 100],
        [320, "rtl", 100],
        [320, "ltr", 200],
      ]) {
        await page.setViewportSize({ width, height: 700 });
        await page.goto(`/${host}/fences/`);
        await page.evaluate(
          ([value, percent]) => {
            document.documentElement.dir = value;
            document.documentElement.style.fontSize = `${percent}%`;
          },
          [dir, size],
        );
        for (const button of [
          service(block(page, "Send this"), "Fixture assistant"),
          copyAndOpen(block(page, "Compare a&b"), "Gemini"),
        ]) {
          await leave(page);
          await button.hover();
          const tip = tooltip(page);
          await expect(tip).toBeVisible();
          const state = `${width}px ${dir} ${size}%: ${await tip.textContent()}`;
          const [a, b] = [await tip.boundingBox(), await button.boundingBox()];
          expect(a.x, state).toBeGreaterThanOrEqual(0);
          expect(a.x + a.width, state).toBeLessThanOrEqual(width);
          expect(a.y, state).toBeGreaterThanOrEqual(0);
          expect(a.y + a.height, state).toBeLessThanOrEqual(700);
          const gap = Math.max(b.y - a.y - a.height, a.y - b.y - b.height);
          expect(gap, state).toBeGreaterThanOrEqual(0);
          expect(gap, state).toBeLessThan(12);
          // Not cut off by the block: the pointer can reach all of it.
          const reached = await tip.evaluate((node) => {
            const { left, right, top, bottom } = node.getBoundingClientRect();
            return [
              [left + 8, top + 8],
              [right - 8, bottom - 8],
            ].every(([x, y]) => document.elementFromPoint(x, y) === node);
          });
          expect(reached, state).toBe(true);
        }
      }
    });

    test("has a readable tooltip, in your colors if set", async ({ page }) => {
      const colors = () =>
        tooltip(page).evaluate((node) => {
          const context = document.createElement("canvas").getContext("2d");
          const { color, backgroundColor } = getComputedStyle(node);
          return [color, backgroundColor].map((value) => {
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = value;
            context.fillRect(0, 0, 1, 1);
            return [...context.getImageData(0, 0, 1, 1).data];
          });
        });
      const luminance = (rgb) => {
        const [r, g, b] = rgb.slice(0, 3).map((part) => {
          const c = part / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      for (const media of [
        { colorScheme: "light", forcedColors: "none" },
        { colorScheme: "dark", forcedColors: "none" },
        { colorScheme: "dark", forcedColors: "active" },
      ]) {
        await page.emulateMedia(media);
        await page.goto(`/${host}/fences/`);
        await service(block(page, "Send this"), "Fixture assistant").hover();
        const [text, background] = await colors();
        expect(background[3], "opaque").toBe(255);
        const [dim, bright] = [text, background]
          .map(luminance)
          .sort((a, b) => a - b);
        expect(
          (bright + 0.05) / (dim + 0.05),
          JSON.stringify(media),
        ).toBeGreaterThanOrEqual(4.5);
        await leave(page);
        await expect(tooltip(page)).toBeHidden();
      }
      await page.emulateMedia({ forcedColors: "none" });
      await page.addStyleTag({
        content: `
          :root { --remark-prompt-tooltip-color: rgb(1, 2, 3); }
          .remark-prompt {
            --remark-prompt-tooltip-background: rgb(250, 251, 252);
          }`,
      });
      await service(block(page, "Send this"), "Fixture assistant").hover();
      expect(await colors()).toEqual([
        [1, 2, 3, 255],
        [250, 251, 252, 255],
      ]);
    });

    test("shows a tooltip while the page is still loading", async ({
      page,
    }) => {
      const errors = [];
      page.on("console", (message) => {
        if (/React|hydrat/i.test(message.text())) errors.push(message.text());
      });
      // Before React takes over the page, which must find it as it was sent.
      await page.addInitScript(() => {
        const timer = setInterval(() => {
          const button = document.querySelector(
            ".remark-prompt-actions > button[title]",
          );
          if (!window.__remarkPrompt || !button) return;
          clearInterval(timer);
          button.dispatchEvent(
            new PointerEvent("pointerover", {
              bubbles: true,
              pointerType: "mouse",
            }),
          );
        });
      });
      await page.goto(`/${host}/fences/`);
      if (host !== "starlight") await reactReady(page);
      await expect(tooltip(page)).toBeVisible();
      await page.waitForTimeout(300);
      expect(errors).toEqual([]);
    });

    test("keeps the browser's tooltip without popovers", async ({ page }) => {
      await page.addInitScript(() => {
        delete HTMLElement.prototype.popover;
      });
      await page.goto(`/${host}/fences/`);
      const button = service(block(page, "Send this"), "Fixture assistant");
      await button.hover();
      await page.waitForTimeout(200);
      await expect(tooltip(page)).toHaveCount(0);
      await expect(button).toHaveAttribute(
        "title",
        "Open in Fixture assistant",
      );
    });

    test("copies after following a link to another page", async ({ page }) => {
      await page.goto(`/${host}/fences/`);
      await page.evaluate(() => {
        window.sameDocument = true;
      });
      await page.locator(`a[href="/${host}/"]:visible`).first().click();
      const prompt = block(page, "Add a welcome email");
      await expect(prompt).toBeVisible();
      expect(await page.evaluate(() => Boolean(window.sameDocument))).toBe(
        clientNavigation[host],
      );
      await expect(prompt.getByRole("radio", { name: "Prompt" })).toBeChecked();
      await copies(page, prompt);
      await page.goBack();
      await service(block(page, "Send this"), "Fixture assistant").hover();
      await expect(tooltip(page)).toHaveText("Open in Fixture assistant");
      // It goes when its button does.
      await page.goForward();
      await expect(prompt).toBeVisible();
      await expect(tooltip(page)).toBeHidden();
    });

    test("switches views anywhere on a label", async ({ page }) => {
      for (const [route, start] of [
        ["long/", "- Check"],
        ["raw-first/", "Explain"],
      ]) {
        await page.goto(`/${host}/${route}`);
        const prompt = block(page, start);
        for (const [name, view] of [
          ["Prompt", "preview"],
          ["Raw", "markdown"],
          ["Prompt", "preview"],
        ]) {
          const label = viewLabel(prompt, name);
          await label.scrollIntoViewIfNeeded();
          for (const part of ["start", "middle", "end"]) {
            await prompt
              .getByRole("radio", { name: name === "Raw" ? "Prompt" : "Raw" })
              .evaluate((radio) => {
                radio.checked = true;
              });
            // Measured now, because the selected view's bold name is wider.
            const { x, y, width, height } = await label.boundingBox();
            const left = { start: 2, middle: width / 2, end: width - 2 }[part];
            await page.mouse.click(x + left, y + height / 2);
            await checkViews(prompt, view);
          }
        }
      }
    });

    test("gives one prompt a theme, whatever the site's theme", async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/${host}/settings/`);
      const look = (name) =>
        block(page, `Use the look of **${name}**`).evaluate((node) =>
          [
            node,
            ...node.querySelectorAll(
              ".remark-prompt-title, .remark-prompt-body, .remark-prompt-actions, .remark-prompt-copy, .remark-prompt-service button",
            ),
          ].map((part) => {
            const style = getComputedStyle(part);
            return [
              "border",
              "borderRadius",
              "backgroundColor",
              "boxShadow",
              "color",
              "fontFamily",
              "paddingLeft",
            ].map((name) => style[name]);
          }),
        );
      const native = await look("the site");
      expect(await look("no theme")).toEqual(native);
      const own = {};
      for (const name of Object.keys(themes)) {
        own[name] = await look(name[0].toUpperCase() + name.slice(1));
        expect(own[name], name).not.toEqual(native);
      }
      for (const [name, css] of Object.entries(themes)) {
        const sheet = await page.addStyleTag({ content: css });
        expect(await look("the site"), name).toEqual(own[name]);
        expect(await look("no theme"), name).toEqual(native);
        for (const other of Object.keys(themes))
          expect(
            await look(other[0].toUpperCase() + other.slice(1)),
            `${other} on a site with ${name}`,
          ).toEqual(own[other]);
        await sheet.evaluate((node) => node.remove());
      }
    });

    test("ranks a prompt's theme between the site's settings and its class", async ({
      page,
    }) => {
      await page.goto(`/${host}/settings/`);
      const [card, line] = [
        block(page, "Use the look of **Card"),
        block(page, "Use the look of **Line"),
      ];
      await page.addStyleTag({
        content: ":root { --remark-prompt-radius: 3px; }",
      });
      await expect(card).toHaveCSS("border-radius", "16px");
      await expect(line).toHaveCSS("border-radius", "0px");
      await page.addStyleTag({
        content: ".promo { --remark-prompt-radius: 5px; }",
      });
      await expect(card).toHaveCSS("border-radius", "16px");
      await expect(line).toHaveCSS("border-radius", "5px");
      await page.addStyleTag({
        content: ".remark-prompt { --remark-prompt-radius: 7px; }",
      });
      await expect(card).toHaveCSS("border-radius", "7px");
    });

    test("gives one prompt its own layout, menu and tooltip", async ({
      page,
    }) => {
      await page.goto(`/${host}/settings/`);
      const prompt = block(page, "Set up **Acme Mail**");
      await checkViews(prompt, "markdown");
      expect((await shownLines(prompt)).shown).toBeLessThan(6);
      const [copy, claude, body] = await Promise.all(
        [
          ".remark-prompt-copy",
          "[data-service=claude]",
          ".remark-prompt-body",
        ].map((part) => prompt.locator(part).boundingBox()),
      );
      expect(copy.y).toBeGreaterThan(body.y + body.height - 1);
      expect(copy.x).toBeGreaterThan(claude.x);
      expect(copy.width).toBeLessThan(60);
      await copies(page, prompt);

      const { corners, back } = await prompt.evaluate((node) => {
        const { borderRadius, backgroundColor } = getComputedStyle(node);
        return { corners: borderRadius, back: backgroundColor };
      });
      await menuButton(prompt).click();
      await expect(menuList(prompt)).toHaveCSS("border-radius", corners);
      await expect(menuList(prompt)).toHaveCSS("background-color", back);
      await expect(service(prompt, "Cursor")).toHaveText("Cursor");
      await page.keyboard.press("Escape");
      await service(prompt, "Claude").hover();
      await expect(tooltip(page)).toHaveText("Open in Claude");
      await expect(tooltip(page)).toHaveCSS("border-radius", "8px");

      // The next prompt keeps the site's.
      const other = block(page, "Use the look of **the site");
      await checkViews(other, "preview");
      await expect(other.locator(".remark-prompt-copy")).toHaveText("Copy");
    });

    test("lets one class of yours change any part, also on hover", async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const look = {
        backgroundColor: "rgb(1, 2, 3)",
        color: "rgb(4, 5, 6)",
        paddingLeft: "13px",
        borderTopLeftRadius: "11px",
        fontSize: "21px",
      };
      for (const route of ["settings", "fences"]) {
        await page.goto(`/${host}/${route}/`);
        if (host !== "starlight") await reactReady(page);
        for (const title of await page.locator(".remark-prompt-title").all())
          if (!(await title.locator("xpath=..").getAttribute("open")))
            await title.evaluate((node) => {
              node.parentElement.open = true;
            });
        for (const part of Object.keys(promptOptions.classes)) {
          const node = page.locator(`.own-${part}`).first();
          if (!(await node.count())) continue;
          const sheet = await page.addStyleTag({
            content: `.own-${part} {
              background: rgb(1, 2, 3); color: rgb(4, 5, 6);
              padding: 13px; border-radius: 11px; font-size: 21px;
            }`,
          });
          const nodes = page.locator(`.own-${part}`);
          const read = () =>
            nodes.evaluateAll(
              (all, wanted) => [
                ...new Set(
                  all.flatMap((it) =>
                    Object.entries(wanted)
                      .filter(([key, value]) => {
                        // A logo's colors are its image. A shortened prompt
                        // keeps its sides, so that it stays in line.
                        if (it.matches("[data-full-color]") && /ackg/.test(key))
                          return false;
                        if (
                          it.matches(".remark-prompt-long") &&
                          /padd/.test(key)
                        )
                          return false;
                        return getComputedStyle(it)[key] !== value;
                      })
                      .map(([key]) => key),
                  ),
                ),
              ],
              look,
            );
          expect(await read(), `${route}, ${part}`).toEqual([]);
          for (const it of await nodes.all()) {
            if (!(await it.isVisible())) continue;
            await it.hover({ force: true });
            // Docusaurus colors its own links on hover.
            const isLink =
              host === "docusaurus" &&
              (await it.evaluate((el) => el.matches("a, a *")));
            expect(
              (await read()).filter((key) => !(isLink && key === "color")),
              `${route}, ${part}, hovered`,
            ).toEqual([]);
          }
          await sheet.evaluate((it) => it.remove());
        }
      }
    });

    test("fits every theme of one prompt, and cuts nothing off", async ({
      page,
    }) => {
      await fits(page, host, "/**/", "settings/");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto(`/${host}/settings/`);
      const prompt = block(page, "Set up **Acme Mail**");
      await viewLabel(prompt, "Prompt").click();
      await leave(page);
      await cutsNoSides(page, prompt);
    });

    for (const colorScheme of ["light", "dark"])
      for (const width of [1280, 390])
        test(`has accessible themes for one prompt in ${colorScheme} mode at ${width}px`, async ({
          page,
        }) => {
          await page.setViewportSize({ width, height: 800 });
          await page.emulateMedia({ colorScheme });
          await isAccessible(page, host, ["settings/"]);
        });

    test("opens on Raw when it is listed first", async ({ page }) => {
      await page.goto(`/${host}/raw-first/`);
      const prompt = block(page, "Explain");
      await checkViews(prompt, "markdown");
      await viewLabel(prompt, "Prompt").click();
      await checkViews(prompt, "preview");
      await page.keyboard.press("ArrowLeft");
      await checkViews(prompt, "markdown");
    });

    test("shows one view without a switch, or a gap for it", async ({
      page,
    }) => {
      for (const [route, view] of [
        ["prompt-only", preview],
        ["raw-only", source],
      ]) {
        await page.goto(`/${host}/${route}/`);
        const prompt = block(page, "Explain");
        await expect(view(prompt)).toBeVisible();
        await expect(page.getByRole("radio")).toHaveCount(0);
        const { y } = await view(prompt).boundingBox();
        const body = prompt.locator(".remark-prompt-body");
        expect(y - (await body.boundingBox()).y, route).toBeLessThan(14);
      }
    });

    test("shortens a long prompt in every layout", async ({ page }) => {
      for (const width of [1280, 390])
        for (const route of Object.keys(layouts)) {
          const state = `${width}px, ${route}`;
          await page.setViewportSize({ width, height: 800 });
          await page.goto(`/${host}/${route}/`);
          const prompt = block(page, "Move my app");
          await isShortened(prompt, state);
          await more(prompt).click();
          await isWhole(prompt, state);
          await more(prompt).click();
          await isShortened(prompt, state);
          await expect(more(block(page, "Explain")), state).toHaveCount(0);
          if (route !== "raw-first") continue;
          await viewLabel(prompt, "Prompt").click();
          await isShortened(prompt, `${state}, the other view`);
        }
    });

    test("copies and opens the same text in every layout", async ({ page }) => {
      for (const route of Object.keys(layouts)) {
        await page.goto(`/${host}/${route}/`);
        for (const prompt of await page.locator(".remark-prompt").all())
          await copies(page, prompt);
        const url = await openedBy(
          page,
          service(block(page, "Move my app"), "Claude"),
        );
        expect(unix(url.searchParams.get("q"))).toBe(
          await promptText(block(page, "Move my app")),
        );
      }
    });

    test("puts the buttons below the prompt, or below a closed title", async ({
      page,
    }) => {
      const box = (prompt, part) =>
        prompt.locator(`.remark-prompt-${part}`).boundingBox();
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`/${host}/raw-first/`);
        const prompt = block(page, "Move my app");
        const button = await more(prompt).boundingBox();
        const below = await box(prompt, "actions");
        expect(below.y).toBeGreaterThanOrEqual(button.y + button.height + 8);

        const closed = block(page, "Pick **one**");
        const title = await box(closed, "title");
        const actions = await box(closed, "actions");
        expect(Math.abs(actions.y - title.y - title.height)).toBeLessThan(1);
        await copies(page, closed);
        await expect(status(closed)).toHaveText("Prompt copied.");
        const said = await status(closed).boundingBox();
        const whole = await closed.boundingBox();
        expect(said.y).toBeGreaterThanOrEqual(actions.y + actions.height - 1);
        expect(said.y + said.height).toBeLessThanOrEqual(
          whole.y + whole.height,
        );
      }
    });

    test("keeps the menu and tooltip of buttons below on the screen", async ({
      page,
    }) => {
      const inView = async (it, button, state) => {
        await expect(it, state).toBeInViewport({ ratio: 1 });
        const a = await it.boundingBox();
        const b = await button.boundingBox();
        const gap = Math.max(a.y - b.y - b.height, b.y - a.y - a.height);
        expect(gap, state).toBeGreaterThanOrEqual(0);
        expect(gap, state).toBeLessThan(16);
      };
      for (const width of [1280, 320])
        for (const block_ of ["start", "end"]) {
          const state = `${width}px, at the ${block_} of the screen`;
          await page.setViewportSize({ width, height: 700 });
          await page.goto(`/${host}/raw-first/`);
          const scrollTo = (button) =>
            button.evaluate((node, where) => {
              node.style.scrollMargin = "5rem";
              node.scrollIntoView({ block: where, behavior: "instant" });
            }, block_);
          const menu = menuButton(block(page, "Pick **one**"));
          await scrollTo(menu);
          await menu.click();
          await inView(menuList(block(page, "Pick **one**")), menu, state);
          await page.keyboard.press("Escape");
          const gemini = copyAndOpen(block(page, "Move my app"), "Gemini");
          await scrollTo(gemini);
          await gemini.hover();
          await inView(tooltip(page), gemini, state);
          await leave(page);
        }
    });

    test("sends a Chinese prompt to the assistants of a Chinese site", async ({
      page,
    }) => {
      for (const url of ["https://www.kimi.com/**", "https://chat.qwen.ai/**"])
        await page.context().route(url, (route) => route.fulfill({ body: "" }));
      await page.goto(`/${host}/chinese/`);
      const prompt = block(page, "把我的应用");
      const send = (name) =>
        prompt.getByRole("button", { name: `在 ${name} 中打开`, exact: true });
      const text = await promptText(prompt);
      const kimi = await openedBy(page, send("Kimi"));
      expect(kimi.pathname).toBe("/_prefill_chat");
      expect(kimi.searchParams.get("send_immediately")).toBe("false");
      expect(unix(kimi.searchParams.get("prefill_prompt"))).toBe(text);
      const qwen = await openedBy(page, send("Qwen"));
      expect(unix(qwen.searchParams.get("text"))).toBe(text);
      for (const [name, url] of [
        ["DeepSeek", "https://chat.deepseek.com/"],
        ["豆包", "https://www.doubao.com/chat/"],
      ])
        await expect(
          prompt.getByRole("button", {
            name: `复制提示词并打开 ${name}`,
            exact: true,
          }),
        ).toHaveAttribute("data-open-url", url);
      await copies(page, prompt);
      await expect(status(prompt)).toHaveText("提示词已复制。");
    });

    test("shows the logos that are in the block", async ({ page }) => {
      await page.goto(`/${host}/chinese/`);
      for (const colorScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme });
        const logos = page.locator(
          ".remark-prompt-service .remark-prompt-icon:visible, [data-logo] .remark-prompt-icon:visible",
        );
        // Four buttons, and three on the menu.
        await expect(logos).toHaveCount(7);
        for (const logo of await logos.all()) {
          const loaded = await logo.evaluate(async (node) => {
            const style = getComputedStyle(node);
            const [, src] =
              /url\("(data:.*)"\)/.exec(
                `${style.maskImage} ${style.backgroundImage}`,
              ) ?? [];
            const image = new Image();
            image.src = src;
            await image.decode();
            return image.naturalWidth;
          });
          expect(loaded).toBeGreaterThan(0);
        }
      }
    });

    for (const [name, css] of [["no", "/**/"], ...Object.entries(themes)])
      test.describe(`other layouts with ${name} theme`, () => {
        test("fit in Chinese", async ({ page }) => {
          await fits(page, host, css, "chinese/");
        });
        for (const colorScheme of ["light", "dark"])
          test(`are accessible in Chinese in ${colorScheme} mode`, async ({
            page,
          }) => {
            await page.emulateMedia({ colorScheme });
            await isAccessible(page, host, ["chinese/"], css);
          });
        test("fit, and cut nothing off", async ({ page }) => {
          await fits(page, host, css, "raw-first/");
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.goto(`/${host}/prompt-only/`);
          await page.addStyleTag({ content: css });
          await cutsNoSides(page, block(page, "Move my app"));
        });
        for (const colorScheme of ["light", "dark"])
          test(`have no accessibility violations in ${colorScheme} mode`, async ({
            page,
          }) => {
            await page.emulateMedia({ colorScheme });
            const routes = name === "no" ? Object.keys(layouts) : ["raw-first"];
            await isAccessible(
              page,
              host,
              routes.map((route) => `${route}/`),
              css,
            );
          });
      });

    test.describe("without JavaScript", () => {
      test.use({ javaScriptEnabled: false });

      test("still opens on the first view listed", async ({ page }) => {
        await page.goto(`/${host}/raw-first/`);
        const prompt = block(page, "Explain");
        await expect(source(prompt)).toBeVisible();
        await expect(preview(prompt)).toBeHidden();
        expect(await looksSelected(prompt, "Raw")).toBe(true);
        expect(await looksSelected(prompt, "Prompt")).toBe(false);
        await viewLabel(prompt, "Prompt").click();
        await checkViews(prompt, "preview");
        await viewLabel(prompt, "Raw").click();
        await checkViews(prompt, "markdown");
      });

      test("still collapses, switches and opens forms", async ({ page }) => {
        await page.goto(`/${host}/fences/`);
        const prompt = block(page, "Send this to the fixture");
        await expect(preview(prompt)).toBeHidden();
        await prompt.locator("summary").click();
        await checkViews(prompt, "preview");
        await viewLabel(prompt, "Raw").click();
        await checkViews(prompt, "markdown");
        await expect(prompt.locator(".remark-prompt-copy")).toBeHidden();
        const url = await openedBy(page, service(prompt, "Fixture assistant"));
        expect(url.searchParams.get("q")).toBe(await promptText(prompt));
        await expect(service(prompt, "Fixture assistant")).toHaveAttribute(
          "title",
        );
        const other = block(page, "Compare a&b");
        await expect(other.locator("[data-open-url]")).toBeHidden();
        await expect(other.getByRole("link")).toBeVisible();
        const menu = block(page, "Pick a service");
        await menuButton(menu).click();
        await expect(service(menuList(menu), "Claude")).toBeVisible();
        await expect(menuList(menu).locator("[data-open-url]")).toBeHidden();

        await page.goto(`/${host}/long/`);
        const long = block(page, "Move my app");
        await isShortened(long, "without JavaScript");
        await more(long).click();
        await isWhole(long, "without JavaScript");
        await more(long).click();
        await isShortened(long, "without JavaScript");
      });
    });

    for (const colorScheme of ["light", "dark"]) {
      test.describe(`in ${colorScheme} mode`, () => {
        test.use({ colorScheme });

        for (const route of [...demoPages, "markdown/", "fences/", "long/"])
          test(`has no accessibility violations on /${route}`, async ({
            page,
          }) => {
            await isAccessible(page, host, [route]);
          });

        test("has readable colors on every demo page", async ({ page }) => {
          await page.emulateMedia({ reducedMotion: "reduce" });
          for (const route of demoPages) {
            await page.goto(`/${host}/${route}`);
            const { violations } = await new AxeBuilder({ page })
              .withRules(["color-contrast"])
              // Tested on their own.
              .exclude(".remark-prompt")
              // Fumadocs's own colors.
              .exclude(host === "fumadocs" ? "pre" : ".none")
              .analyze();
            const nodes = violations.flatMap((violation) => violation.nodes);
            expect(
              nodes.map((node) => [
                node.any[0].data.contrastRatio,
                node.html.slice(0, 120),
              ]),
              route,
            ).toEqual([]);
          }
        });
      });
    }
  });
}
