// Records the README's demo from the README's own example and the built package.
// Run `pnpm build` first. Needs ffmpeg, and a browser that Playwright can start:
// `node scripts/recordDemo.mjs [msedge]`.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import remarkPrompt from "../dist/index.js";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const [, example] = read("README.md")
  .replaceAll("\r\n", "\n")
  .match(/^````md\n(.*?)\n````$/ms);
const block = await unified()
  .use(remarkParse)
  .use(remarkPrompt)
  .use(remarkRehype)
  .use(rehypeStringify)
  .process(example);

const framesPerSecond = 12.5;
const page = `<!doctype html><meta charset="utf-8"><title>Demo</title>
<link rel="stylesheet" href="/dist/styles.css">
<style>
  body { margin: 0; padding: 20px 28px 28px; background: #b5e550; color: #16240a; font: 17px/1.5 system-ui, sans-serif; }
  nav { display: flex; gap: 8px; margin-bottom: 14px; font-weight: 700; }
  nav span { padding: 5px 14px; border-radius: 99px; }
  nav .on { background: #16240a; color: #fff; }
  main { position: relative; height: 294px; border-radius: 12px; background: #fff; }
  main > * { position: absolute; inset: 24px; margin: 0; }
  code, #written { font-family: ui-monospace, Consolas, monospace; }
  #written { font-size: 17px; line-height: 1.75; white-space: pre-wrap; }
  #written::after { content: ""; display: inline-block; width: 2px; height: 1.2em; background: currentColor; vertical-align: text-bottom; }
  #read { opacity: 0; }
  #read .remark-prompt { margin: 0; }
  #read :not(pre) > code { padding: .1em .35em; border-radius: 4px; background: #f0f0f0; font-size: .88em; }
  #pointer { inset: auto; left: 0; top: 0; opacity: 0; filter: drop-shadow(0 1px 1px #0006); }
</style>
<nav><span id="write-tab" class="on">You write</span><span id="read-tab">Readers get</span></nav>
<main><div id="written"></div><div id="read">${block}</div>
<svg id="pointer" width="26" height="26" viewBox="0 0 24 24"><path d="M5 2l14 11-6.5 1L9 21z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg></main>
<script type="module">import "/dist/client.js";</script>`;

const frames = mkdtempSync(join(tmpdir(), "remark-prompt-demo-"));
const browser = await chromium.launch({ channel: process.argv[2] });
try {
  const context = await browser.newContext({
    viewport: { width: 760, height: 394 },
    deviceScaleFactor: 2,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const tab = await context.newPage();
  // A real address, since browsers copy only on a secure page.
  await tab.route("http://localhost/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (!pathname.startsWith("/dist/"))
      return route.fulfill({ body: page, contentType: "text/html" });
    const contentType = pathname.endsWith(".css")
      ? "text/css"
      : "text/javascript";
    return route.fulfill({ body: read(`.${pathname}`), contentType });
  });
  await tab.goto("http://localhost/");

  let count = 0;
  const hold = async (seconds) => {
    const picture = await tab.screenshot();
    for (let i = 0; i < Math.round(seconds * framesPerSecond); i++)
      writeFileSync(
        join(frames, `${String(count++).padStart(3, "0")}.png`),
        picture,
      );
  };
  /** Draws each step from 0 to 1, slowing down at the end. */
  const play = async (seconds, draw, values) => {
    const steps = Math.round(seconds * framesPerSecond);
    for (let step = 1; step <= steps; step++) {
      await tab.evaluate(draw, {
        ...values,
        part: 1 - (1 - step / steps) ** 2,
      });
      await hold(1 / framesPerSecond);
    }
  };

  await play(
    1.7,
    ({ text, part }) => {
      document.querySelector("#written").textContent = text.slice(
        0,
        Math.round(text.length * part),
      );
    },
    { text: example },
  );
  await hold(0.5);
  await tab.evaluate(() => {
    document.querySelector("#write-tab").className = "";
    document.querySelector("#read-tab").className = "on";
    document.querySelector("#written").hidden = true;
  });
  await play(0.3, ({ part }) => {
    document.querySelector("#read").style.opacity = part;
  });
  await hold(0.7);

  const copy = tab.locator(".remark-prompt-copy");
  const box = await copy.boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height * 0.6];
  await play(
    0.6,
    ({ x, y, part }) => {
      const pointer = document.querySelector("#pointer");
      const { left, top } = pointer.parentElement.getBoundingClientRect();
      pointer.style.opacity = 1;
      pointer.style.translate = `${x - left + (1 - part) * 60}px ${y - top + (1 - part) * 150}px`;
    },
    { x, y },
  );
  await hold(0.2);
  await copy.click();
  await tab.getByText("Prompt copied.").waitFor();
  await hold(1);
} finally {
  await browser.close();
}

// One set of colors for the whole demo. `-loop -1` plays it once.
const { status, error } = spawnSync(
  "ffmpeg",
  [
    ...["-v", "error", "-y", "-framerate", `${framesPerSecond}`],
    ...["-i", join(frames, "%03d.png"), "-filter_complex"],
    "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none",
    ...["-loop", "-1", "docs/images/demo.gif"],
  ],
  { cwd: root, stdio: "inherit" },
);
rmSync(frames, { recursive: true });
if (error) throw error;
process.exitCode = status;
