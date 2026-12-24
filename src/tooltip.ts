import { classes, selector } from "./core/contract.js";

/** Between the button and the tooltip, with room for the arrow. */
const gap = 6;
/** Between the tooltip and the edge of the screen. */
const edge = 4;
/** Time to move the pointer from the button onto the tooltip. */
const grace = 150;
/** How long the page may still be scrolling to a button after Tab reached it. */
const arrival = 1000;
/** Set on the block by the stylesheet, and passed on to the tooltip. */
const look = [
  "--_tooltip-background",
  "--_tooltip-color",
  "--_radius",
  "--_font",
];

/**
 * Shows our own tooltip for buttons in the row that have a `title`: also on
 * keyboard focus, and in the site's style. A popover at the end of the page,
 * because the block clips what is outside it, and React redraws the page if it
 * finds anything new in the block while loading. Without popovers, the browser's
 * own tooltip stays.
 */
export const addTooltips = () => {
  if (!("popover" in HTMLElement.prototype)) return;
  const names = new WeakMap<Element, string>();
  const tip = document.createElement("div");
  tip.className = classes.tooltip;
  tip.popover = "manual";
  // The button already has this name.
  tip.setAttribute("aria-hidden", "true");
  let shownFor: Element | undefined;
  let placedAt: DOMRect | undefined;
  let focusedAt = Number.NEGATIVE_INFINITY;
  let leaving: ReturnType<typeof setTimeout> | undefined;

  const buttonAt = (target: EventTarget | null) => {
    const button =
      target instanceof Element &&
      target.closest(`${selector(classes.actions)} :is(button, a)`);
    // In the menu, a tooltip would cover the item above.
    return button && !button.closest(selector(classes.menuList))
      ? button
      : undefined;
  };

  const place = () => {
    if (!shownFor) return;
    // Measured from the corner, so that the text isn't squeezed at the edge.
    Object.assign(tip.style, { margin: "0", inset: "0 auto auto 0" });
    const button = shownFor.getBoundingClientRect();
    placedAt = button;
    const { clientWidth, clientHeight } = document.documentElement;
    const { offsetWidth: width, offsetHeight: height } = tip;
    const within = (value: number, size: number, room: number) =>
      Math.max(edge, Math.min(value, room - size - edge));
    const center = button.left + button.width / 2;
    const left = within(center - width / 2, width, clientWidth);
    const below = button.top - gap - height < edge;
    const top = below ? button.bottom + gap : button.top - gap - height;
    tip.style.inset = `${within(top, height, clientHeight)}px auto auto ${left}px`;
    tip.style.setProperty("--_arrow", `${center - left}px`);
    tip.toggleAttribute("data-below", below);
  };

  const hide = () => {
    clearTimeout(leaving);
    removal.disconnect();
    shownFor = undefined;
    tip.remove();
  };

  // The button may go with its page while the pointer stays where it was.
  const removal = new MutationObserver(() => {
    if (!shownFor?.isConnected) hide();
  });

  const show = (button: Element) => {
    clearTimeout(leaving);
    if (button === shownFor) return;
    // Taken off the button, or the browser would show it too.
    const title = button.getAttribute("title");
    if (title) names.set(button, title);
    button.removeAttribute("title");
    const name = names.get(button);
    const root = button.closest(selector(classes.root));
    if (!name || !root) return hide();
    shownFor = button;
    tip.textContent = name;
    const style = getComputedStyle(root);
    for (const key of look)
      tip.style.setProperty(key, style.getPropertyValue(key));
    tip.dir = style.direction;
    document.body.append(tip);
    tip.showPopover();
    place();
    removal.observe(document.body, { childList: true, subtree: true });
  };

  document.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    if (event.target === tip) return clearTimeout(leaving);
    const button = buttonAt(event.target);
    // Not when moving within a button, or it would be back after Escape.
    if (button && button !== buttonAt(event.relatedTarget)) show(button);
  });
  document.addEventListener("pointerout", (event) => {
    if (!shownFor || shownFor.matches(":focus-visible")) return;
    if (event.target !== tip && buttonAt(event.target) !== shownFor) return;
    if (buttonAt(event.relatedTarget) === shownFor) return;
    clearTimeout(leaving);
    leaving = setTimeout(hide, grace);
  });
  document.addEventListener("focusin", (event) => {
    const button = buttonAt(event.target);
    if (!button?.matches(":focus-visible")) return;
    focusedAt = event.timeStamp;
    show(button);
  });
  document.addEventListener("focusout", (event) => {
    if (event.target === shownFor) hide();
  });
  document.addEventListener("click", hide, true);
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") hide();
    },
    true,
  );
  document.addEventListener(
    "scroll",
    (event) => {
      if (!shownFor) return;
      // Something else scrolled, or the page did before the tooltip opened.
      const { x, y } = shownFor.getBoundingClientRect();
      if (x === placedAt?.x && y === placedAt.y) return;
      // Tab scrolls to the button it reaches.
      if (event.timeStamp - focusedAt < arrival) place();
      else hide();
    },
    { capture: true, passive: true },
  );
  window.addEventListener("resize", hide);
};
