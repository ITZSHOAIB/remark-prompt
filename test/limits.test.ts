import { describe, expect, it } from "vitest";
import { createRegistry, submittedAction } from "../src/core/services.js";
import type { RemarkPromptOptions } from "../src/index.js";
import { remarkHtml, satteriHtml } from "./helpers.js";

const custom = (url: string, maxLength?: number) => {
  const service = createRegistry({ x: { label: "X", url, maxLength } }).get(
    "x",
  );
  if (!service) throw new Error("not registered");
  return service;
};
const form = "https://x.test/chat?q={prompt}";
const link = "https://x.test/#prompt={prompt}";
const kind = (url: string, value: string, maxLength?: number) =>
  submittedAction(custom(url, maxLength), value).kind;

describe("length limit", () => {
  it.each([
    ["form", form],
    ["link", link],
  ])("sends 8,000 characters in a %s, and copies 8,001", (sent, url) => {
    expect(kind(url, "a".repeat(8000))).toBe(sent);
    expect(kind(url, "a".repeat(8001))).toBe("copy");
  });

  it("applies to every preset that takes a prompt", () => {
    for (const [id, service] of createRegistry()) {
      const { kind: normal } = service.action;
      expect(submittedAction(service, "a".repeat(8000)).kind, id).toBe(normal);
      expect(submittedAction(service, "a".repeat(8001)).kind, id).toBe("copy");
    }
  });

  // Encoded length of each value, as a form and as a link sends it.
  it.each([
    ["a space", " ", 1, 3],
    ["a line break", "\n", 6, 3],
    ["a Windows line break", "\r\n", 6, 6],
    ["a lone carriage return", "\r", 6, 3],
    ["a non-English letter", "ü", 6, 6],
    ["an emoji", "🙂", 12, 12],
    ["a tilde", "~", 3, 1],
  ])("measures %s as it is sent", (_, value, inForm, inLink) => {
    expect(kind(form, value, inForm)).toBe("form");
    expect(kind(link, value, inLink)).toBe("link");
    if (inForm > 1) expect(kind(form, value, inForm - 1)).toBe("copy");
    if (inLink > 1) expect(kind(link, value, inLink - 1)).toBe("copy");
  });

  it("lets maxLength raise the limit", () => {
    expect(kind(form, "a".repeat(9000), 9000)).toBe("form");
    expect(kind(form, "a".repeat(9001), 9000)).toBe("copy");
  });

  it.each([
    ["https://x.test/chat?q={prompt}", "https://x.test/chat"],
    [
      "https://x.test/chat?team=a%20b&q={prompt}&t=1#top",
      "https://x.test/chat?team=a+b&t=1#top",
    ],
    ["https://x.test/new?a=1#prompt={prompt}", "https://x.test/new?a=1"],
    ["https://x.test/ask/{prompt}/go?a=1", "https://x.test/"],
  ])("opens %s without the prompt", (url, bare) => {
    expect(submittedAction(custom(url, 1), "long")).toEqual({
      kind: "copy",
      url: bare,
    });
  });
});

const processors: Record<
  string,
  (markdown: string, options?: RemarkPromptOptions) => Promise<string>
> = {
  remark: remarkHtml,
  Sätteri: async (markdown, options) => satteriHtml(markdown, options),
};

describe.each(Object.entries(processors))("%s output", (_, render) => {
  const options: RemarkPromptOptions = {
    customServices: {
      claude: {
        label: "Claude",
        url: "https://claude.ai/new?q={prompt}",
        maxLength: 5,
      },
      hash: { label: "Hash", url: link, maxLength: 5 },
    },
  };

  it("stores an over-limit prompt once, outside every link and form", async () => {
    const html = await render(
      "```prompt claude hash chatgpt\nsecret\n```\n",
      options,
    );
    const actions = html.slice(html.indexOf("remark-prompt-actions"));
    expect(actions).toContain('data-open-url="https://claude.ai/new"');
    expect(actions).toContain('data-open-url="https://x.test/"');
    expect(actions).toContain('action="https://chatgpt.com/"');
    expect(actions.match(/secret/g)).toHaveLength(1); // ChatGPT's form
    expect(html).toContain('data-prompt="secret"');
  });

  it("names copy-and-open buttons for what they do", async () => {
    const html = await render("```prompt gemini\nHi\n```\n");
    expect(html).toContain('aria-label="Copy the prompt and open Gemini"');
    expect(html).toContain('title="Copy the prompt and open Gemini"');
  });

  it("writes every message from labels, with $ in names kept", async () => {
    const html = await render("```prompt cash\nHi\n```\n", {
      customServices: { cash: { label: "Ca$$h", url: "https://c.test/" } },
      labels: {
        view: "Ansicht",
        copyAndOpen: "{service} öffnen",
        copied: "Kopiert.",
        pasteInto: "In {service} einfügen.",
        copyFailed: "Fehler.",
      },
    });
    expect(html).toContain('role="radiogroup" aria-label="Ansicht"');
    expect(html).toContain('aria-label="Ca$$h öffnen"');
    expect(html).toContain('data-copied-message="Kopiert."');
    expect(html).toContain('data-copied-message="In Ca$$h einfügen."');
    expect(html).toContain('data-failed-message="Fehler."');
  });

  it("starts with an empty polite status", async () => {
    const html = await render("```prompt\nHi\n```\n");
    expect(html).toMatch(
      /<div class="remark-prompt-status" role="status"[^>]*><\/div>/,
    );
  });
});
