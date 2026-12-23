// One click listener on `document`, so prompts rendered later by client-side
// navigation work too. Importing on the server does nothing.
import { attributes, classes, selector } from "./core/contract.js";

declare global {
  interface Window {
    __remarkPrompt?: boolean;
  }
}

// Async, so a missing clipboard (plain http) rejects instead of throwing.
const copyText = async (text: string) => navigator.clipboard.writeText(text);

if (typeof document !== "undefined" && !window.__remarkPrompt) {
  window.__remarkPrompt = true;
  document.addEventListener("click", async (event) => {
    const target = event.target instanceof Element ? event.target : null;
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
