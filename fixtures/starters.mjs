// Builds a starter from examples/ the way someone who copies it would: outside
// this repo, with npm, and with the published package. Without a name, all of
// them: `node fixtures/starters.mjs [name]`.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const outputs = { docusaurus: "build", fumadocs: "out", starlight: "dist" };
const pages = {
  docusaurus: "docs/index.md",
  fumadocs: "content/docs/index.mdx",
  starlight: "src/content/docs/index.md",
};
const names = process.argv[2] ? [process.argv[2]] : Object.keys(outputs);

async function run(command, cwd) {
  const child = spawn(command, { cwd, shell: true });
  let output = "";
  for (const stream of [child.stdout, child.stderr])
    stream.setEncoding("utf8").on("data", (chunk) => {
      output += chunk;
    });
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject).on("close", resolve);
  });
  assert.equal(code, 0, `${command}\n${output}`);
  return output;
}

async function check(name) {
  const folder = await mkdtemp(path.join(tmpdir(), `starter-${name}-`));
  try {
    await cp(new URL(`../examples/${name}`, import.meta.url), folder, {
      recursive: true,
      filter: (file) => !/node_modules|\.(next|astro|docusaurus)$/.test(file),
    });
    // The starters have no lockfile, so this skips releases from the last days.
    await run(
      "npm install --ignore-scripts --no-audit --no-fund --min-release-age=3 --min-release-age-exclude=remark-prompt",
      folder,
    );
    const log = await run("npm run build", folder);
    assert.doesNotMatch(log, /\[remark-prompt\]/, `${name} has no warning`);

    const output = path.join(folder, outputs[name]);
    const written = await readFile(path.join(folder, pages[name]), "utf8");
    const html = await readFile(path.join(output, "index.html"), "utf8");
    assert.equal(
      html.match(/<div class="remark-prompt[ "][^>]*data-prompt=/g)?.length,
      written.match(/^`{3,}prompt/gm).length,
      `${name} shows every prompt as a block`,
    );
    for (const [type, content] of [
      [".css", ".remark-prompt-copy"],
      [".js", "data-copy-failed"],
    ]) {
      const files = (await readdir(output, { recursive: true })).filter(
        (file) => file.endsWith(type),
      );
      const texts = await Promise.all(
        files.map((file) => readFile(path.join(output, file), "utf8")),
      );
      assert.ok(
        [html, ...texts].some((text) => text.includes(content)),
        `${name} has the block's ${type}`,
      );
    }
    console.log(`${name}: installs, builds and shows its prompts`);
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}

await Promise.all(names.map(check));
