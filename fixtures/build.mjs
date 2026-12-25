// Builds every host from a clean cache, since a cached page prints no warnings,
// checks that the mistyped service in content/fences.mdx is reported, and puts
// the sites in demo-dist/ next to the start page. That folder is deployed.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cp, rename, rm } from "node:fs/promises";
import { buildLanding } from "./landing.mjs";

const caches = {
  docusaurus: [".docusaurus", "node_modules/.cache"],
  starlight: [".astro", "node_modules/.astro"],
  fumadocs: [".next", ".source"],
  docs: [".next", ".source"],
};
// Our own docs. The others are sites made to test the package on.
const folder = (host) => (host === "docs" ? "../site" : host);

const outputs = {
  docusaurus: "docusaurus/build/",
  starlight: "starlight/dist/",
  fumadocs: "fumadocs/out/",
  docs: "../site/out/",
};

async function build(host) {
  for (const cache of caches[host])
    await rm(new URL(`${folder(host)}/${cache}`, import.meta.url), {
      recursive: true,
      force: true,
    });

  const child = spawn(
    `pnpm --filter @remark-prompt/fixture-${host} run build`,
    {
      cwd: new URL("..", import.meta.url),
      shell: true,
    },
  );
  let output = "";
  for (const stream of [child.stdout, child.stderr])
    stream.setEncoding("utf8").on("data", (chunk) => {
      output += chunk;
    });
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject).on("close", resolve);
  });
  console.log(`\n== ${host}\n${output}`);
  return { host, code, output };
}

for (const { host, code, output } of await Promise.all(
  Object.keys(caches).map(build),
)) {
  assert.equal(code, 0, `${host} build`);
  if (host === "docs") continue;
  assert.match(
    output,
    /\[remark-prompt\] .*fences\.mdx.* Unknown service "cursro"\./,
    `${host} prints the unknown-service warning`,
  );
}

const demo = new URL("../demo-dist/", import.meta.url);
await buildLanding();
for (const [host, output] of Object.entries(outputs))
  await cp(new URL(output, import.meta.url), new URL(`${host}/`, demo), {
    recursive: true,
  });
// Search engines and AI tools look for these at the root.
for (const file of ["llms.txt", "sitemap.xml"])
  await rename(new URL(`docs/${file}`, demo), new URL(file, demo));
