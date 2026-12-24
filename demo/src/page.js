import "remark-prompt/client.js";
import { Chameleon, tongue } from "./chameleon.js";
import { docsFrame } from "./frame.js";
import { skins } from "./looks.js";

const $ = (selector, within = document) => within.querySelector(selector);
const $$ = (selector, within = document) => [
  ...within.querySelectorAll(selector),
];
const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function whenNear(element, run) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      run();
    },
    { rootMargin: "400px" },
  );
  observer.observe(element);
}

// Copy buttons for the command and the settings.
for (const button of $$(".copy"))
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(
        $("code", button.parentElement).textContent.trim(),
      );
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select it";
    }
    setTimeout(() => {
      button.textContent = "Copy";
    }, 1800);
  });

// ---- The chameleon ----

const food = $$(".food button");
const stage = $("#top .stage");
const machine = $(".machine", stage);
const [written, made] = [$(".written", machine), $(".made", machine)];
const [showWritten, showMade] = $$("input", machine);
const startLook = matchMedia("(prefers-color-scheme: dark)").matches
  ? "night"
  : "leaf";
const chameleons = $$("canvas.chameleon").map(
  (canvas) => new Chameleon(canvas, skins[startLook], calm),
);
const [hungry] = chameleons;
const pressed = (look) => {
  for (const button of food)
    button.setAttribute("aria-pressed", String(button.value === look));
};
pressed(startLook);

const middle = (element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
};
let busy = false;
// The last color tapped while it was still eating.
let waiting;

// It eats a color, and the page and its skin take on that look.
async function eatColor(button) {
  const look = button.value;
  if (busy) {
    waiting = button;
    return;
  }
  if (button.getAttribute("aria-pressed") === "true") return;
  busy = true;
  hungry.see(...middle(button));
  if (!calm.matches) {
    setTimeout(() => button.classList.add("eaten"), 165);
    await tongue($("#air"), hungry.mouth(), middle(button), button);
  }
  const change = () => {
    root.dataset.look = look;
    button.classList.remove("eaten");
    pressed(look);
  };
  const recolor = () => {
    for (const chameleon of chameleons) chameleon.change(skins[look]);
  };
  if (calm.matches || !document.startViewTransition) {
    change();
    recolor();
  } else {
    const [x, y] = hungry.mouth();
    const reach = Math.hypot(
      Math.max(x, innerWidth - x),
      Math.max(y, innerHeight - y),
    );
    root.style.setProperty("--x", `${x}px`);
    root.style.setProperty("--y", `${y}px`);
    root.style.setProperty("--reach", `${reach}px`);
    const transition = document.startViewTransition(change);
    transition.ready.then(recolor, recolor);
    await transition.finished;
  }
  finish();
}
function finish() {
  busy = false;
  const next = waiting;
  waiting = undefined;
  if (next) eatColor(next);
}
for (const button of food)
  button.addEventListener("click", () => eatColor(button));

// It eats the Markdown, and the block comes out.
async function eatMarkdown() {
  showMade.checked = true;
  if (calm.matches || busy) return;
  busy = true;
  machine.classList.add("eating");
  const [x, y] = middle(written);
  const target = [x, Math.min(y, innerHeight - 40)];
  const mouth = hungry.mouth();
  hungry.see(...target);
  const { left, top } = written.getBoundingClientRect();
  written.style.transformOrigin = `${mouth[0] - left}px ${mouth[1] - top}px`;
  const swallowed = written.animate(
    [
      { transform: "none", opacity: 1 },
      { transform: "scale(.96)", opacity: 1, offset: 0.35 },
      { transform: "scale(.04)", opacity: 0.6 },
    ],
    { duration: 480, delay: 90, easing: "ease-in", fill: "both" },
  );
  await Promise.all([
    tongue($("#air"), mouth, target),
    swallowed.finished.catch(() => {}),
  ]);
  machine.classList.remove("eating");
  swallowed.cancel();
  hungry.swallow();
  await made.animate(
    [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0)" }],
    { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" },
  ).finished;
  finish();
}
showMade.addEventListener("change", eatMarkdown);

for (const type of ["pointermove", "pointerdown"])
  addEventListener(
    type,
    ({ clientX, clientY }) => {
      if (!busy) hungry.see(clientX, clientY);
    },
    { passive: true },
  );

// Once, on arrival, it does both by itself. Any touch, key or scroll stops it.
if (root.classList.contains("intro")) {
  showWritten.checked = true;
  root.classList.remove("intro");
  let used = false;
  const stop = () => {
    used = true;
  };
  for (const type of ["pointerdown", "keydown", "scroll"])
    addEventListener(type, stop, { once: true, passive: true });
  // A click also comes from the arrow keys, and when it was already checked.
  let choseWritten = false;
  showWritten.addEventListener("click", () => {
    choseWritten = true;
  });
  (async () => {
    await wait(1500);
    // The reader sees the result, unless they asked for the Markdown.
    if (used) {
      if (!choseWritten) showMade.checked = true;
      return;
    }
    await eatMarkdown();
    await wait(900);
    // A bright color would dazzle someone who reads in the dark.
    if (!used && startLook === "leaf") eatColor(food[2]);
  })();
}

// ---- The editor ----

const lab = $("#try");
const editor = $("textarea", lab);
const words = $$(".words button", lab);
const syntaxes = $$('[name="syntax"]', lab);
const message = $(".message", lab);
const fence = /^(`{3,}prompt)([^\n]*)/;
const directive = /^:::prompt(?:\{([^\n]*)\})?[^\n]*/;
const meta = () =>
  (
    editor.value.match(fence)?.[2] ??
    editor.value.match(directive)?.[1] ??
    ""
  ).trim();
// Leaves the title alone, which may contain one of the words.
const listed = () =>
  meta()
    .replace(/title="[^"]*"/, "")
    .split(/\s+/);

function setMeta(text) {
  editor.value = fence.test(editor.value)
    ? editor.value.replace(fence, (_, start) => `${start} ${text}`.trimEnd())
    : editor.value.replace(directive, () => `:::prompt{${text}}`);
}

let render;
function update() {
  const now = listed();
  for (const word of words)
    word.setAttribute("aria-pressed", String(now.includes(word.textContent)));
  if (!render) return;
  const { html, warnings } = render(editor.value);
  $(".made", lab).innerHTML = html;
  message.textContent = html.includes("data-prompt=")
    ? warnings.join(" ")
    : "Start with a line that says ```prompt or :::prompt to get a block.";
}
editor.addEventListener("input", update);
for (const word of words)
  word.addEventListener("click", () => {
    const title = meta().match(/title="[^"]*"/)?.[0];
    const id = word.textContent;
    const others = listed().filter((item) => item && item !== id);
    if (!listed().includes(id)) others[id === "open" ? "unshift" : "push"](id);
    setMeta([title, ...others].filter(Boolean).join(" "));
    update();
  });
for (const syntax of syntaxes)
  syntax.addEventListener("change", () => {
    const text = meta();
    const body = editor.value.split("\n").slice(1).join("\n");
    const inside = body.replace(/\n?(`{3,}|:::)\s*$/, "");
    editor.value =
      syntax.value === "fence"
        ? `\`\`\`prompt ${text}\n${inside}\n\`\`\``
        : `:::prompt{${text}}\n${inside}\n:::`;
    update();
  });
update();
whenNear(lab, async () => {
  ({ render } = await import("./live.js"));
  update();
  lab.dataset.ready = "";
});

// ---- The three sites ----

const sites = $("#docs");
const show = docsFrame($(".frame", sites), calm);
const site = () => $('[name="site"]:checked', sites).value;
whenNear($(".frame", sites), () => {
  show(site());
  for (const input of $$('[name="site"]', sites))
    input.addEventListener("change", () => show(site()));
});
