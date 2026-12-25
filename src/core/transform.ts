import type { Code, Node } from "mdast";
import {
  type ButtonOption,
  type IconOption,
  promptButtons,
  resolveButtons,
  resolveIcons,
  serviceButton,
} from "./buttons.js";
import { classes, type PromptElement, type PromptPart } from "./contract.js";
import { excerptProblem } from "./excerpt.js";
import { positionProblem, type ViewOption, viewsProblem } from "./layout.js";
import { buildPrompt, type Labels } from "./render.js";
import {
  createRegistry,
  type ResolvedService,
  type ServiceDefinition,
  type ServiceId,
} from "./services.js";
import { readSettings } from "./settings.js";
import {
  type DirectiveLike,
  type PromptMeta,
  parseMeta,
  readDirective,
} from "./syntax.js";

export interface RemarkPromptOptions {
  /** Services offered when a prompt names none. Default `["claude", "chatgpt"]`. */
  services?: ServiceId[];
  /**
   * Every button, in order: `"copy"`, service ids, and at most one
   * `{ menu: [ids] }`. Use it instead of `services`.
   */
  buttons?: ButtonOption[];
  /**
   * Buttons have icons by default. `false` turns them off; an object sets or
   * turns off (`false`) one by service id, `copy` or `menu`.
   */
  icons?: false | Record<string, IconOption | false>;
  /**
   * Show the icon without text on every button that has one, or on these ids.
   * Inside the menu, the text stays.
   */
  iconOnly?: boolean | string[];
  /**
   * How many lines of a long prompt show before "Show all". Default 12;
   * `false` always shows all of it.
   */
  excerpt?: number | false;
  /**
   * The views to show, in order: `"prompt"`, `"raw"`, or both. The first one
   * opens first; with only one, there is no switch. Default `["prompt", "raw"]`.
   */
  views?: ViewOption[];
  /**
   * `"bottom"` puts the buttons below the prompt. A closed prompt keeps them
   * under its title. Default `"top"`.
   */
  buttonsPosition?: "top" | "bottom";
  /**
   * Your own classes for any part, added after ours. On a button, a link or the
   * name of a view, they go on what the reader clicks.
   */
  classes?: Partial<Record<PromptPart, string>>;
  /** Add services, or replace presets, by id. `{prompt}` marks where the prompt goes. */
  customServices?: Record<string, ServiceDefinition>;
  /** UI strings, for translated sites. */
  labels?: Partial<Labels>;
}

const defaultLabels: Labels = {
  title: "Prompt",
  preview: "Prompt",
  markdown: "Raw",
  copy: "Copy",
  showAll: "Show all",
  showLess: "Show less",
  menu: "Open in",
  open: "Open in {service}",
  copyAndOpen: "Copy the prompt and open {service}",
  view: "View",
  copied: "Prompt copied.",
  pasteInto: "Prompt copied. Paste it into {service}.",
  copyFailed: "Couldn't copy the prompt. Select and copy it from the Raw view.",
};

/** Each part's own classes, as a list. */
const resolveClasses = (options: Partial<Record<string, string>>) => {
  const parts = Object.keys(classes).filter((part) => part !== "tooltip");
  const own = new Map<string, string[]>();
  for (const [part, value] of Object.entries(options)) {
    if (!parts.includes(part))
      throw new Error(
        `remark-prompt: classes: unknown part "${part}". Parts: ${parts.join(", ")}.`,
      );
    if (typeof value !== "string")
      throw new Error(`remark-prompt: classes: "${part}" needs a string.`);
    own.set(part, classList(value));
  }
  return (part: PromptPart) => own.get(part) ?? [];
};

const classList = (value = "") => value.split(/\s+/).filter(Boolean);

// Adapters attach source locations to warnings.
type WarningSink = (message: string) => void;

interface FileTransform {
  fence(node: Readonly<Code>, warn: WarningSink): PromptElement | undefined;
  directive<Child extends Node>(
    node: DirectiveLike<Child>,
    context: {
      source: () => string;
      labelText: (label: Child) => string;
      warn: WarningSink;
    },
  ): PromptElement | undefined;
}

/** Resolve plugin options once, then create an independent transform per file. */
export function createTransform(
  options: RemarkPromptOptions,
): () => FileTransform {
  const registry = createRegistry(options.customServices);
  const lookup =
    (option: string) =>
    (id: string): ResolvedService => {
      const service = registry.get(id);
      if (!service)
        throw new Error(`remark-prompt: ${option}: unknown service "${id}".`);
      return service;
    };
  if (options.buttons && options.services)
    throw new Error("remark-prompt: use buttons or services, not both.");
  const siteButtons = options.buttons
    ? resolveButtons(options.buttons, lookup("buttons"))
    : [
        { kind: "copy" as const },
        ...(options.services ?? ["claude", "chatgpt"])
          .map(lookup("services"))
          .map(serviceButton),
      ];
  const { iconOnly = false } = options;
  const look = {
    icons: resolveIcons(options.icons ?? {}, (id) => registry.has(id)),
    iconOnly: (id: string) =>
      Array.isArray(iconOnly) ? iconOnly.includes(id) : iconOnly,
  };
  if (Array.isArray(iconOnly))
    for (const id of iconOnly)
      if (!look.icons.has(id))
        throw new Error(`remark-prompt: iconOnly: "${id}" has no icon.`);
  const {
    excerpt = 12,
    views = ["prompt", "raw"],
    buttonsPosition = "top",
  } = options;
  for (const [name, problem] of [
    ["excerpt", excerptProblem(excerpt)],
    ["views", viewsProblem(views)],
    ["buttonsPosition", positionProblem(buttonsPosition)],
  ])
    if (problem) throw new Error(`remark-prompt: ${name}: ${problem}`);
  const ownClasses = resolveClasses(options.classes ?? {});
  const labels = { ...defaultLabels, ...options.labels };
  // There is no Raw view to name without the switch.
  const oneViewLabels = {
    ...labels,
    copyFailed:
      options.labels?.copyFailed ??
      "Couldn't copy the prompt. Open it and copy the text.",
  };

  return () => {
    let count = 0;

    const render = (
      value: string,
      {
        notServices,
        services,
        menu,
        settings: written,
        className,
        ...meta
      }: PromptMeta,
      warn: WarningSink,
    ) => {
      for (const id of new Set([...services, ...(menu ?? [])])) {
        if (id === "copy" || registry.has(id) || notServices.includes(id))
          continue;
        const known = [...registry.keys()].join(", ");
        warn(`Unknown service "${id}". Known services: ${known}.`);
      }
      if (menu?.length === 0) warn('No service after "menu".');
      if (menu?.includes("copy")) warn("Copy can't go in the menu.");
      const known = (ids: string[] = []) =>
        ids.flatMap((id) => registry.get(id) ?? []);
      const direct = services
        // Copy shows once, where it is named first.
        .filter((id, i) => id !== "copy" || services.indexOf(id) === i)
        .flatMap((id) =>
          id === "copy"
            ? [{ kind: "copy" as const }]
            : known([id]).map(serviceButton),
        );
      const inMenu = known(menu);
      const { iconOnly: onlyIcons, ...settings } = readSettings(written, warn);
      const layout = { views, buttonsPosition, excerpt, ...settings };
      return buildPrompt(
        {
          ...meta,
          ...layout,
          id: `remark-prompt-${count++}`,
          value,
          className: classList(className),
          buttons:
            direct.length || inMenu.length
              ? promptButtons(siteButtons, direct, inMenu)
              : siteButtons,
        },
        layout.views.length === 1 ? oneViewLabels : labels,
        {
          ...look,
          classes: ownClasses,
          iconOnly: onlyIcons === undefined ? look.iconOnly : () => onlyIcons,
        },
      );
    };

    return {
      fence(node, warn) {
        if (node.lang !== "prompt" || !node.value.trim()) return;
        return render(node.value, parseMeta(node.meta ?? ""), warn);
      },
      directive(node, { source, labelText, warn }) {
        if (node.name !== "prompt") return;
        const { value, ...meta } = readDirective(node, source(), labelText);
        if (!value.trim()) return;
        return render(value, meta, warn);
      },
    };
  };
}
