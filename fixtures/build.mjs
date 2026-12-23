// Builds every host from a clean cache, since a cached page prints no warnings,
// and checks that the mistyped service in content/fences.mdx is reported.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";

const caches = {
  docusaurus: [".docusaurus", "node_modules/.cache"],
  starlight: [".astro", "node_modules/.astro"],
  fumadocs: [".next", ".source"],
};

async function build(host) {
  for (const cache of caches[host])
    await rm(new URL(`${host}/${cache}`, import.meta.url), {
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
  assert.match(
    output,
    /\[remark-prompt\] .*fences\.mdx.* Unknown service "cursro"\./,
    `${host} prints the unknown-service warning`,
  );
}
