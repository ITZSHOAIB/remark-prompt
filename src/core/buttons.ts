import { logos } from "./logos.js";
import { type ResolvedService, type ServiceId, services } from "./services.js";

/** `"copy"`, a service id, or one drop-down menu of services. */
export type ButtonOption = "copy" | ServiceId | { menu: ServiceId[] };

/**
 * An image address, drawn in the button's text color. `fullColor` shows the
 * image as it is.
 */
export type IconOption = string | { src: string; fullColor?: boolean };

export type Button =
  | { kind: "copy" }
  | { kind: "service"; service: ResolvedService }
  | { kind: "menu"; services: readonly ResolvedService[] };

export interface Icon {
  /** Absent when the image is in our stylesheet. */
  src?: string;
  fullColor: boolean;
}

const fail = (message: string): never => {
  throw new Error(`remark-prompt: ${message}`);
};

export const serviceButton = (service: ResolvedService): Button => ({
  kind: "service",
  service,
});

export const resolveButtons = (
  options: readonly ButtonOption[],
  lookup: (id: string) => ResolvedService,
): Button[] => {
  const seen = new Set<string>();
  const once = (id: string) => {
    if (seen.has(id)) fail(`buttons: "${id}" is listed twice.`);
    seen.add(id);
    return id;
  };
  let hasMenu = false;
  return options.map((option) => {
    if (option === "copy") {
      once(option);
      return { kind: "copy" };
    }
    if (typeof option === "string") return serviceButton(lookup(once(option)));
    if (hasMenu) fail("buttons: there can be only one menu.");
    hasMenu = true;
    if (!option.menu?.length) fail("buttons: the menu is empty.");
    if (option.menu.includes("copy"))
      fail("buttons: copy can't go in the menu.");
    return {
      kind: "menu",
      services: option.menu.map((id) => lookup(once(id))),
    };
  });
};

/**
 * The buttons a prompt names. Unless it names Copy, that is first, last or absent
 * as on the site.
 */
export const promptButtons = (
  site: readonly Button[],
  direct: readonly Button[],
  menu: readonly ResolvedService[],
): Button[] => {
  const chosen = [...direct];
  if (menu.length) chosen.push({ kind: "menu", services: menu });
  const isCopy = ({ kind }: Button) => kind === "copy";
  const copyAt = site.findIndex(isCopy);
  if (copyAt === -1 || direct.some(isCopy)) return chosen;
  return copyAt === 0
    ? [{ kind: "copy" }, ...chosen]
    : [...chosen, { kind: "copy" }];
};

/** Presets whose logo has its own colors. */
const colorLogos = new Set([
  "claude",
  "copilot",
  "deepseek",
  "doubao",
  "gemini",
  "mistral",
  "perplexity",
]);

const logoSrc = (id: string) =>
  logos[id] &&
  `data:image/svg+xml,${logos[id].replace(/[%#<>"]/g, encodeURIComponent)}`;

/** The icon of every button: ours, unless the site sets its own or turns it off. */
export const resolveIcons = (
  options: false | Record<string, IconOption | false>,
  isService: (id: string) => boolean,
): ReadonlyMap<string, Icon> => {
  const icons = new Map<string, Icon>();
  if (options === false) return icons;
  for (const id of ["copy", "menu", ...Object.keys(services)])
    icons.set(id, { src: logoSrc(id), fullColor: colorLogos.has(id) });
  for (const [id, option] of Object.entries(options)) {
    if (!icons.has(id) && !isService(id))
      fail(`icons: unknown button "${id}".`);
    if (option === false) {
      icons.delete(id);
      continue;
    }
    const { src, fullColor = false } =
      typeof option === "string" ? { src: option } : option;
    if (!src) fail(`icons: "${id}" needs an image address, or false.`);
    // Relative addresses would change meaning from page to page.
    if (!/^(\/|https?:|data:image\/)/i.test(src))
      fail(`icons: "${src}" must start with /, https: or data:image/.`);
    icons.set(id, { src, fullColor });
  }
  return icons;
};
