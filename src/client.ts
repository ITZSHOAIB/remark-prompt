// Listens on `document`, so prompts rendered later by client-side navigation
// work too. Importing on the server does nothing.
import { attributes, classes, selector } from "./core/contract.js";
import { addTooltips } from "./tooltip.js";

declare global {
  interface Window {
    __remarkPrompt?: boolean;
  }
}

// Async, so a missing clipboard (plain http) rejects instead of throwing.
const copyText = async (text: string) => navigator.clipboard.writeText(text);

if (typeof document !== "undefined" && !window.__remarkPrompt) {
  window.__remarkPrompt = true;
  addTooltips();
  // Tells screen readers which view is open, where the HTML couldn't: now, and
  // in prompts rendered later.
  const checkStart = (within: ParentNode) => {
    for (const views of within.querySelectorAll(selector(classes.views))) {
      const start = views.querySelector<HTMLInputElement>(
        selector(classes.viewPreview),
      );
      if (start && !views.querySelector(":checked")) start.checked = true;
    }
  };
  checkStart(document);
  new MutationObserver((changes) => {
    for (const { addedNodes } of changes)
      for (const node of addedNodes)
        if (node instanceof Element) checkStart(node);
  }).observe(document.documentElement, { childList: true, subtree: true });
  const moreOf = (inside: Element) =>
    inside
      .closest(selector(classes.root))
      ?.querySelector<HTMLDetailsElement>(selector(classes.more));
  const scrollPage = (top: number) =>
    window.scrollBy({ top, behavior: "instant" });
  // The browser scrolled inside a shortened prompt, to a word the reader
  // searched for. Show all of it instead, with that word in the same place.
  document.addEventListener(
    "scroll",
    ({ target }) => {
      if (
        !(target instanceof Element && target.matches(selector(classes.long)))
      )
        return;
      const { scrollTop } = target;
      const more = moreOf(target);
      if (!more || more.open || !scrollTop) return;
      more.open = true;
      target.scrollTop = 0;
      scrollPage(scrollTop);
    },
    { capture: true, passive: true },
  );
  document.addEventListener("click", async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    // Keeps "Show less" where it is on the screen, as the prompt above it
    // shrinks. Otherwise the reader ends up far below the block.
    const toggle = target?.closest(`${selector(classes.more)} > summary`);
    const more = toggle && moreOf(toggle);
    if (toggle && more?.open) {
      const { top } = toggle.getBoundingClientRect();
      event.preventDefault();
      more.open = false;
      scrollPage(toggle.getBoundingClientRect().top - top);
    }
    // Choosing from the menu closes it.
    if (target?.closest("button, a"))
      target.closest<HTMLElement>(selector(classes.menuList))?.hidePopover?.();
    const opener = target?.closest(`[${attributes.openUrl}]`);
    const button = opener ?? target?.closest(selector(classes.copy));
    if (!button) return;
    const root = button.closest(selector(classes.root));
    const value = root?.getAttribute(attributes.prompt);
    if (!root || value == null) return;
    const status = root.querySelector(selector(classes.status));
    // Emptied first, then filled in a later task, so that screen readers
    // announce the same message again.
    if (status) status.textContent = "";
    const say = (message: string | null | undefined) =>
      setTimeout(() => {
        if (status) status.textContent = message ?? "";
      }, 100);
    root
      .querySelector(`[${attributes.copyFailed}]`)
      ?.removeAttribute(attributes.copyFailed);
    // Start copying, then open, both within the click. Opening uses up the
    // click, so a copy started after it would need permission; a window opened
    // after awaiting the copy would be blocked.
    const copying = copyText(value);
    const url = opener?.getAttribute(attributes.openUrl);
    if (url) window.open(url, "_blank", "noopener,noreferrer");
    try {
      await copying;
      button.setAttribute(attributes.copied, "");
      say(button.getAttribute(attributes.copiedMessage));
      setTimeout(() => button.removeAttribute(attributes.copied), 2000);
    } catch {
      button.setAttribute(attributes.copyFailed, "");
      say(status?.getAttribute(attributes.failedMessage));
    }
  });
}
