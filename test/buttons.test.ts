import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { logos } from "../src/core/logos.js";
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
    ).toContain(">Mehr</span>");
  });

  it("shows our icons by default, hidden from screen readers", async () => {
    const html = await render(fence(), site);
    const icons = html.match(menuIcon) ?? [];
    // Copy, Claude, two logos on the menu's button, and two in the menu.
    expect(icons).toHaveLength(6);
    for (const icon of icons) {
      expect(icon).toContain('aria-hidden="true"');
      // The image is in the stylesheet.
      expect(icon).not.toContain("style=");
    }
    expect(html).toContain(">Copy</span></button>");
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
    expect(await icons({ copy: false, claude: false })).toBe(4);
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

  describe("the menu's button", () => {
    /** As `text? | logos | +count | name?`. */
    const face = async (options: RemarkPromptOptions, meta = "") => {
      const html = await render(fence(meta), options);
      const [button = ""] =
        html.match(/<button[^>]*class="remark-prompt-menu".*?<\/button>/s) ??
        [];
      const texts = [...button.matchAll(/>([^<]+)</g)].map(([, text]) => text);
      return {
        text: texts.filter((text) => !/^\+\d+$/.test(text ?? "")).join(""),
        logos: [...button.matchAll(/data-logo="([^"]*)"/g)].map(([, id]) => id),
        count: button.match(/\+\d+/)?.[0],
        name: button.match(/aria-label="([^"]*)"/)?.[1],
        arrow: /<span class="remark-prompt-icon"/.test(
          button.replace(/<span data-logo.*?<\/span><\/span>/gs, ""),
        ),
        button,
      };
    };
    const four = ["chatgpt", "cursor", "gemini", "grok"];
    const menu = (ids: string[]) => ({ buttons: ["copy", { menu: ids }] });

    it("shows the logos of the first three services, and how many more", async () => {
      expect(await face(menu(four.slice(0, 3)))).toMatchObject({
        text: "Open in",
        logos: ["chatgpt", "cursor", "gemini"],
        count: undefined,
        name: undefined,
        arrow: false,
      });
      expect(await face(menu(four))).toMatchObject({
        logos: ["chatgpt", "cursor", "gemini"],
        count: "+1",
      });
      // Not read out, so the button is still "Open in".
      expect((await face(menu(four))).button).toMatch(
        /Open in<\/span><span class="remark-prompt-logos" aria-hidden="true">/,
      );
      expect((await face({}, "claude menu grok")).logos).toEqual(["grok"]);
    });

    it("skips a logo that is off, and uses the site's own", async () => {
      const options = {
        ...menu(["chatgpt", "team", "cursor"]),
        customServices: { team: { label: "Team", url: "https://team.test/" } },
      };
      expect(await face(options)).toMatchObject({
        logos: ["chatgpt", "cursor"],
        count: "+1",
      });
      const icons = {
        chatgpt: false as const,
        team: { src: "/team.svg", fullColor: true },
      };
      const own = await face({ ...options, icons });
      expect(own).toMatchObject({ logos: ["team", "cursor"], count: "+1" });
      expect(own.button).toContain("/team.svg");
    });

    it("keeps the arrow without logos, and the site's own icon", async () => {
      const off = { chatgpt: false as const };
      const arrow = { logos: [], count: undefined, arrow: true };
      const site = menu(["chatgpt"]);
      expect(await face({ ...site, icons: off })).toMatchObject(arrow);
      expect(await face({ ...site, icons: { menu: "/m.svg" } })).toMatchObject(
        arrow,
      );
      for (const icons of [false as const, { menu: false as const }])
        expect(await face({ ...site, icons })).toMatchObject({
          ...arrow,
          arrow: false,
          text: "Open in",
        });
    });

    it("can be only logos", async () => {
      expect(await face({ ...menu(four), iconOnly: ["menu"] })).toMatchObject({
        text: "",
        logos: ["chatgpt", "cursor", "gemini"],
        name: "Open in",
      });
    });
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
    expect(menu).toContain(">ChatGPT</span></button>");

    const some = await render(fence(), { ...site, iconOnly: ["claude"] });
    expect(some).toContain(">Copy</span></button>");
    expect(some).not.toContain(">Claude</span></button>");
    // No icon, so its text stays.
    expect(
      await render(fence("grok"), { iconOnly: true, icons: false }),
    ).toContain(">Grok</span></button>");
  });

  // A phone shows only the logos of the services then.
  it("names services in a tooltip from four buttons in the row on", async () => {
    const titles = async (meta: string, options?: RemarkPromptOptions) => {
      const { row, menu } = split(await render(fence(meta), options));
      expect(menu ?? "").not.toMatch(/<button type="submit"[^>]*title=/);
      return [...row.matchAll(/ title="([^"]*)"/g)].map(([, name]) => name);
    };
    expect(await titles("claude chatgpt")).toEqual([]);
    expect(await titles("claude chatgpt cursor")).toEqual([
      "Open in Claude",
      "Open in ChatGPT",
      "Open in Cursor",
    ]);
    expect(await titles("claude menu chatgpt cursor grok")).toEqual([]);
    expect(await titles("claude chatgpt menu cursor grok")).toEqual([
      "Open in Claude",
      "Open in ChatGPT",
    ]);
    // It keeps its text, since it has no icon.
    expect(
      await titles("claude chatgpt cursor", { icons: { cursor: false } }),
    ).toEqual(["Open in Claude", "Open in ChatGPT"]);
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

  it("include every preset, Copy and the menu, once each", () => {
    expect(
      [...files.map((name) => name.slice(0, -4)), ...Object.keys(logos)].sort(),
    ).toEqual([...Object.keys(services), "copy", "menu"].sort());
  });

  it.each(Object.entries(logos))(
    "put %s in the page that shows it",
    (id, svg) => {
      const image = decodeURIComponent(
        satteriHtml(fence(), { buttons: [id] }).match(
          /--_icon: url\((?:"|&#x22;|&quot;)data:image\/svg\+xml,(.*?)(?:"|&#x22;|&quot;)\)/,
        )?.[1] ?? "",
      );
      expect(image).toBe(svg);
      // Tools that read styles as a list would end the style there.
      expect(svg).not.toContain(";");
      expect(satteriHtml(fence())).not.toContain("--_icon");
    },
  );

  it.each(Object.entries(logos))(
    "shows %s in its own colors if it has any",
    (id, svg) => {
      const html = satteriHtml(fence(), { buttons: [id] });
      expect(/data-full-color/.test(html)).toBe(/#[0-9a-f]{6}"/i.test(svg));
    },
  );

  it.each(files)("shows %s in its own colors if it has any", (name) => {
    const svg = readFileSync(new URL(name, folder), "utf8");
    const id = name.slice(0, -4);
    const html = satteriHtml(fence(), {
      buttons: id === "menu" ? [{ menu: ["claude"] }] : [id],
      // Its logo would take the place of the arrow.
      icons: id === "menu" ? { claude: false } : {},
    });
    expect(/data-full-color/.test(html.match(menuIcon)?.[0] ?? "")).toBe(
      /#[0-9a-f]{6}"/i.test(svg),
    );
  });
});
