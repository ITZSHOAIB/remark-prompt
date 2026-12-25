import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type RemarkPromptOptions, services } from "../src/index.js";
import { remarkHtml, satteriHtml } from "./helpers.js";

const fence = (meta = "") => `\`\`\`prompt ${meta}\nHello\n\`\`\`\n`;
const menuIcon = /<span class="remark-prompt-icon"[^>]*><\/span>/g;

const split = (html: string) => {
  const [row = "", menu = ""] = html
    .slice(html.indexOf('class="remark-prompt-actions"'))
    .split('class="remark-prompt-menu-list"');
  return { row, menu };
};
/** The buttons in order, as `copy claude [chatgpt cursor]`. */
const shown = (html: string) => {
  const ids = (part: string) =>
    [...part.matchAll(/class="remark-prompt-copy"|data-service="([^"]*)"/g)]
      .map(([, id]) => id ?? "copy")
      .join(" ");
  const { row, menu } = split(html);
  return [ids(row), menu && `[${ids(menu)}]`].filter(Boolean).join(" ");
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each([
  ["remark", remarkHtml],
  [
    "Sätteri",
    async (markdown: string, options?: RemarkPromptOptions) =>
      satteriHtml(markdown, options),
  ],
])("buttons through %s", (_, render) => {
  const site: RemarkPromptOptions = {
    buttons: ["copy", "claude", { menu: ["chatgpt", "gemini"] }],
  };

  it.each<[string, RemarkPromptOptions, string]>([
    ["the defaults", {}, "copy claude chatgpt"],
    ["`services`", { services: ["cursor"] }, "copy cursor"],
    ["`buttons` in order", { buttons: ["claude", "copy"] }, "claude copy"],
    ["no Copy", { buttons: ["claude"] }, "claude"],
    ["a menu", site, "copy claude [chatgpt gemini]"],
    ["only a menu", { buttons: [{ menu: ["grok"] }] }, "[grok]"],
    ["no buttons", { buttons: [] }, ""],
  ])("shows %s", async (_, options, expected) => {
    expect(shown(await render(fence(), options))).toBe(expected);
  });

  it.each([
    ["cursor", "copy cursor"],
    ["cursor menu grok claude", "copy cursor [grok claude]"],
    ["menu grok open", "copy [grok]"],
  ])("lets a prompt choose with `%s`", async (meta, expected) => {
    expect(shown(await render(fence(meta), site))).toBe(expected);
    const directive = `:::prompt{${meta}}\nHello\n:::\n`;
    expect(shown(await render(directive, site))).toBe(expected);
  });

  it("keeps the site's choice about Copy when a prompt names services", async () => {
    const buttons = (...ids: string[]) => ({ buttons: ids });
    expect(shown(await render(fence("grok"), buttons("claude")))).toBe("grok");
    expect(shown(await render(fence("grok"), buttons("claude", "copy")))).toBe(
      "grok copy",
    );
  });

  it("warns about `menu` with nothing after it", async () => {
    const print = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(shown(await render(fence("claude menu")))).toBe("copy claude");
    expect(print).toHaveBeenCalledOnce();
    expect(print.mock.calls[0]?.[0]).toContain('No service after "menu".');
  });

  it("opens the menu as a popover, one per prompt", async () => {
    const html = await render(fence("menu grok") + fence("menu grok"));
    const targets = [...html.matchAll(/popovertarget="([^"]*)"/g)].map(
      ([, id]) => id,
    );
    expect(new Set(targets).size).toBe(2);
    for (const id of targets)
      expect(html).toMatch(
        new RegExp(`<div[^>]*id="${id}"[^>]*popover="auto"`),
      );
    expect(
      await render(fence("menu grok"), { labels: { menu: "Mehr" } }),
    ).toContain(">Mehr</button>");
  });

  it("shows our icons by default, hidden from screen readers", async () => {
    const html = await render(fence(), site);
    const icons = html.match(menuIcon) ?? [];
    expect(icons).toHaveLength(5);
    for (const icon of icons) {
      expect(icon).toContain('aria-hidden="true"');
      // The image is in the stylesheet.
      expect(icon).not.toContain("style=");
    }
    expect(html).toContain("</span>Copy</button>");
    const custom = { x: { label: "X", url: "https://x.test/" } };
    expect(
      (await render(fence("x"), { customServices: custom })).match(menuIcon),
    ).toHaveLength(1);
  });

  it("turns icons off, all or one at a time", async () => {
    const icons = async (options: RemarkPromptOptions["icons"]) =>
      (await render(fence(), { ...site, icons: options })).match(menuIcon)
        ?.length ?? 0;
    expect(await icons(false)).toBe(0);
    expect(await icons({ copy: false, claude: false })).toBe(3);
  });

  it("uses the site's own icons, in one color or full color", async () => {
    const html = await render(fence("claude grok"), {
      icons: {
        claude: "/claude.svg",
        grok: { src: "/grok.svg", fullColor: true },
      },
    });
    const [, claude, grok] = html.match(menuIcon) ?? [];
    expect(claude).toContain("/claude.svg");
    expect(claude).not.toContain("data-full-color");
    expect(grok).toContain("/grok.svg");
    expect(grok).toContain("data-full-color");
  });

  it("keeps full names on icon-only buttons, and text in the menu", async () => {
    const { row, menu } = split(
      await render(fence(), { ...site, iconOnly: true }),
    );
    for (const name of ["Copy", "Open in Claude", "Open in"]) {
      expect(row).toContain(`aria-label="${name}"`);
      expect(row).toContain(`title="${name}"`);
    }
    expect(row).not.toMatch(/>(Copy|Claude|Open in)</);
    expect(menu).toContain("</span>ChatGPT</button>");

    const some = await render(fence(), { ...site, iconOnly: ["claude"] });
    expect(some).toContain("</span>Copy</button>");
    expect(some).not.toContain("</span>Claude</button>");
    // No icon, so its text stays.
    expect(
      await render(fence("grok"), { iconOnly: true, icons: false }),
    ).toContain(">Grok</button>");
  });

  it("can't be broken out of by an icon's address", async () => {
    const html = await render(fence(), {
      icons: { claude: '/a").svg\\\n' },
    });
    expect(html).toContain("/a%22).svg%5C%0A");
  });
});

describe("mistakes in the options", () => {
  it.each<[RemarkPromptOptions, string]>([
    [{ buttons: ["cluade"] }, 'buttons: unknown service "cluade"'],
    [{ buttons: [{ menu: ["cluade"] }] }, 'buttons: unknown service "cluade"'],
    [{ buttons: [{ menu: [] }] }, "buttons: the menu is empty"],
    [
      { buttons: [{ menu: ["grok"] }, { menu: ["claude"] }] },
      "buttons: there can be only one menu",
    ],
    [{ buttons: ["copy", "copy"] }, 'buttons: "copy" is listed twice'],
    [{ buttons: [{ menu: ["copy"] }] }, "buttons: copy can't go in the menu"],
    [{ buttons: ["copy"], services: ["claude"] }, "use buttons or services"],
    [{ icons: { cluade: "/a.svg" } }, 'icons: unknown button "cluade"'],
    [{ icons: { claude: "" } }, 'icons: "claude" needs an image address'],
    [{ iconOnly: ["cluade"] }, 'iconOnly: "cluade" has no icon'],
    [{ icons: { claude: "a.svg" } }, 'icons: "a.svg" must start with /'],
    [
      { customServices: { menu: { label: "M", url: "https://m.test/" } } },
      "can't be one of copy, menu, open, title",
    ],
  ])("%j stops the build", (options, message) => {
    expect(() => satteriHtml("", options)).toThrow(message);
  });
});

describe("our icons", () => {
  const folder = new URL("../src/icons/", import.meta.url);
  const files = readdirSync(folder).filter((name) => name.endsWith(".svg"));

  it("include every preset, Copy and the menu", () => {
    expect(files.map((name) => name.slice(0, -4)).sort()).toEqual(
      [...Object.keys(services), "copy", "menu"].sort(),
    );
  });

  it.each(files)("shows %s in its own colors if it has any", (name) => {
    const svg = readFileSync(new URL(name, folder), "utf8");
    const id = name.slice(0, -4);
    const html = satteriHtml(fence(), {
      buttons: id === "menu" ? [{ menu: ["claude"] }] : [id],
    });
    expect(/data-full-color/.test(html.match(menuIcon)?.[0] ?? "")).toBe(
      /#[0-9a-f]{6}"/i.test(svg),
    );
  });
});
