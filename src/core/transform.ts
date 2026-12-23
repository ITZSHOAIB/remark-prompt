import type { Code, Node } from "mdast";
import type { PromptElement } from "./contract.js";
import { buildPrompt, type Labels } from "./render.js";
import {
  createRegistry,
  type ResolvedService,
  type ServiceDefinition,
  type ServiceId,
} from "./services.js";
import {
  type DirectiveLike,
  type PromptMeta,
  parseMeta,
  readDirective,
} from "./syntax.js";

export interface RemarkPromptOptions {
  /** Services offered when a prompt names none. Default `["claude", "chatgpt"]`. */
  services?: ServiceId[];
  /** Add services, or replace presets, by id. `{prompt}` marks where the prompt goes. */
  customServices?: Record<string, ServiceDefinition>;
  /** UI strings, for translated sites. */
  labels?: Partial<Labels>;
}

const defaultLabels: Labels = {
  title: "Prompt",
  preview: "Preview",
  markdown: "Markdown",
  copy: "Copy",
  open: "Open in {service}",
  copyAndOpen: "Copy the prompt and open {service}",
  view: "View",
  copied: "Prompt copied.",
  pasteInto: "Prompt copied. Paste it into {service}.",
  copyFailed:
    "Couldn't copy the prompt. Select and copy it from the Markdown view.",
};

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
  const lookup = (id: string): ResolvedService => {
    const service = registry.get(id);
    if (!service)
      throw new Error(`remark-prompt: services: unknown service "${id}".`);
    return service;
  };
  const defaults = (options.services ?? ["claude", "chatgpt"]).map(lookup);
  const labels = { ...defaultLabels, ...options.labels };

  return () => {
    let count = 0;

    const render = (
      value: string,
      { notServices, ...meta }: PromptMeta,
      warn: WarningSink,
    ) => {
      for (const id of new Set(meta.services)) {
        if (registry.has(id) || notServices.includes(id)) continue;
        const known = [...registry.keys()].join(", ");
        warn(`Unknown service "${id}". Known services: ${known}.`);
      }
      const named = meta.services.flatMap((id) => registry.get(id) ?? []);
      return buildPrompt(
        {
          ...meta,
          id: `remark-prompt-${count++}`,
          value,
          services: named.length ? named : defaults,
        },
        labels,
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
