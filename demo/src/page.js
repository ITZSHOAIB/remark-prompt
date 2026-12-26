import "remark-prompt/client.js";
import { Chameleon, clamp, tongue } from "./chameleon.js";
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
const the = (selector) =>
  chameleons[$$("canvas.chameleon").indexOf($(selector))];
const pressed = (look) => {
  for (const button of food)
    button.setAttribute("aria-pressed", String(button.value === look));
};
pressed(startLook);

// These sections have a look of their own, never the one of the page.
const rooms = { services: "blue", look: "pink", maker: "sun" };
const roomOf = (id, look) => (rooms[id] === look ? "leaf" : rooms[id]);
the("#look canvas").change(skins[rooms.look]);

const middle = (element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
};
// It asks for a color, looking at one that hops, until it gets the first. The
// label of the food says the same to screen readers.
const says = $(".says", stage);
let fed = false;
async function ask() {
  if (fed) return;
  says.hidden = false;
  if (calm.matches) return;
  for (let i = 0; i < 4; i++) {
    await wait(i ? 3500 : 700);
    if (fed) return;
    const left = food.filter((it) => it.ariaPressed !== "true");
    const button = left[(i * 2 + 1) % left.length];
    if (busy) continue;
    hungry.see(...middle(button));
    button.animate(
      { translate: ["0 0", "0 -.8rem", "0 0", "0 -.3rem", "0 0"] },
      { duration: 700, easing: "ease-in-out", pseudoElement: "::before" },
    );
  }
}
function thank() {
  says.textContent = "Yum! Your docs’ colors work too.";
  says.hidden = false;
  setTimeout(() => {
    says.hidden = true;
  }, 5000);
}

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
  const first = !fed;
  fed = true;
  if (first) says.hidden = true;
  hungry.see(...middle(button));
  if (!calm.matches) {
    setTimeout(() => button.classList.add("eaten"), 165);
    await tongue($("#air"), hungry.mouth(), middle(button), button);
  }
  const change = () => {
    root.dataset.look = look;
    for (const id of Object.keys(rooms))
      $(`#${id}`).className = `room ${roomOf(id, look)}`;
    button.classList.remove("eaten");
    pressed(look);
  };
  const recolor = () => {
    for (const chameleon of chameleons)
      chameleon.change(
        skins[chameleon === the("#look canvas") ? roomOf("look", look) : look],
      );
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
  if (first) thank();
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

// Once, on arrival, it does that by itself, then asks for a color. It waits for
// a scroll to end, and leaves the block to readers who chose a side themselves.
if (root.classList.contains("intro")) {
  showWritten.checked = true;
  root.classList.remove("intro");
  let chose = false;
  // A click also comes from the arrow keys, and when it was already checked.
  for (const side of [showWritten, showMade])
    side.addEventListener("click", () => {
      chose = true;
    });
  let scrolled = 0;
  addEventListener(
    "scroll",
    () => {
      scrolled = performance.now();
    },
    { passive: true },
  );
  (async () => {
    await wait(1500);
    while (!chose && performance.now() - scrolled < 250) await wait(100);
    if (!chose) await eatMarkdown();
    ask();
  })();
} else ask();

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
const reader = the("#try canvas");
editor.addEventListener("input", () => {
  update();
  // It reads along, about where the caret is.
  const before = editor.value.slice(0, editor.selectionStart).split("\n");
  const { left, top, width } = editor.getBoundingClientRect();
  reader.see(
    left + Math.min(width, 16 + before.at(-1).length * 9),
    top + 14 + before.length * 24 - editor.scrollTop,
  );
});
for (const word of words)
  word.addEventListener("click", () => {
    const title = meta().match(/title="[^"]*"/)?.[0];
    const id = word.textContent;
    const others = listed().filter((item) => item && item !== id);
    if (!listed().includes(id)) others[id === "open" ? "unshift" : "push"](id);
    setMeta([title, ...others].filter(Boolean).join(" "));
    if (calm.matches) return update();
    reader.see(...middle(word));
    tongue($("#air"), reader.mouth(), middle(word)).then(() =>
      reader.swallow(),
    );
    setTimeout(update, 170);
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

// ---- The walks ----

for (const canvas of $$(".walker")) {
  const walker = chameleons[$$("canvas.chameleon").indexOf(canvas)];
  const sits = canvas.classList.contains("sitter");
  const track = canvas.parentElement;
  let near = false;
  let last;
  const place = () => {
    if (!near) return;
    const box = track.getBoundingClientRect();
    const size = canvas.clientWidth;
    // How far up the screen it is, from 0 to 1.
    const up = 1 - canvas.getBoundingClientRect().bottom / innerHeight;
    const part = clamp(sits ? up / 0.42 : (up - 0.04) / 0.86);
    // Onto its place on the block, or along the whole edge.
    const way = sits ? innerWidth - box.right + size + 20 : box.width - size;
    const gone = way * (calm.matches ? Number(sits) : part);
    canvas.style.translate = `${sits ? way - gone : -gone}px`;
    if (last !== undefined && Math.abs(gone - last) > 0.3) walker.walk(gone);
    last = gone;
  };
  new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      place();
    },
    { rootMargin: "200px" },
  ).observe(track);
  addEventListener("scroll", () => requestAnimationFrame(place), {
    passive: true,
  });
  addEventListener("resize", place);
}

// ---- The logos ----

const shelf = $("#services");
const catcher = the("#services canvas");
const logos = $$(".logos button", shelf);
const caught = ["claude"];
const title = $(".remark-prompt-title", shelf).textContent.trim();
const text = $("[data-prompt]", shelf).dataset.prompt;
let turn = Promise.resolve();
let touched = false;

async function take(logo) {
  // Before anything changes, so that a failed download can be tried again.
  const { render } = await import("./live.js");
  const id = logo.value;
  const gives = caught.includes(id);
  if (gives) caught.splice(caught.indexOf(id), 1);
  else caught.push(id);
  logo.setAttribute("aria-pressed", String(!gives));
  const spot = middle($("i", logo));
  const moves = !gives && !calm.matches;
  if (moves) {
    catcher.see(...spot);
    setTimeout(() => logo.classList.add("gone"), 165);
    await tongue($("#air"), catcher.mouth(), spot, { value: "logo" });
    catcher.swallow();
  }
  logo.classList.toggle("gone", !gives);
  $(".told", shelf).textContent = gives ? "" : logo.dataset.does;
  // Without a name, a prompt gets the site's buttons. This leaves only Copy.
  const words = caught.join(" ") || "copy";
  $(".typed b", shelf).textContent = words;
  const { html } = render(
    `\`\`\`prompt ${words} open title="${title}"\n${text}\n\`\`\``,
  );
  $(".made", shelf).innerHTML = html.replaceAll("live-prompt", "caught-prompt");
  if (moves)
    $(`.made [data-service="${id}"]`, shelf).animate(
      { scale: [0, 1.15, 1] },
      { duration: 420, easing: "ease-out" },
    );
}
for (const logo of logos)
  logo.addEventListener("click", () => {
    turn = turn
      .then(() => take(logo))
      .catch(() => {
        $(".told", shelf).textContent = "That didn’t load. Please tap again.";
      });
  });
// Someone who is already using this section doesn't need to be shown.
for (const type of ["click", "focusin"])
  shelf.addEventListener(type, () => {
    touched = true;
  });
new IntersectionObserver(
  async ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    await wait(900);
    if (!touched && !calm.matches)
      logos.find(({ value }) => value === "chatgpt").click();
  },
  { threshold: 1 },
).observe($(".catch canvas"));

// ---- The nap ----

const nap = $(".nap");
const sleeper = the(".nap canvas");
sleeper.sleep(true);
$("canvas", nap).addEventListener("click", async () => {
  nap.classList.add("awake");
  sleeper.sleep(false);
  await wait(3500);
  sleeper.sleep(true);
  nap.classList.remove("awake");
});
for (const [element, seen] of [
  [$(".logos"), $(".logos")],
  [nap, $("canvas", nap)],
])
  new IntersectionObserver(([entry]) =>
    element.classList.toggle("near", entry.isIntersecting),
  ).observe(seen);
