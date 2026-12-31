import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { groups } from "./pages.mjs";

const hosts = [
  { name: "docusaurus", highlighter: "prism-code" },
  { name: "starlight", highlighter: "expressive-code" },
  { name: "fumadocs", highlighter: "shiki" },
];

const prompts = (html) =>
  [...html.matchAll(/data-prompt="([^"]*)"/g)].map(([, value]) =>
    value
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
        String.fromCodePoint(Number.parseInt(hex, 16)),
      )
      .replace(/&#(\d+);/g, (_, decimal) =>
        String.fromCodePoint(Number(decimal)),
      )
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&apos;", "'"),
  );

async function loadsAsset(html, directory, basePath, extension, marker) {
  if (html.includes(marker)) return true;
  for (const [, target] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (!target.startsWith(basePath) || !target.endsWith(extension)) continue;
    const asset = await readFile(
      new URL(target.slice(basePath.length), directory),
      "utf8",
    );
    if (asset.includes(marker)) return true;
  }
  return false;
}

const demo = new URL("../demo-dist/", import.meta.url);
const headers = (await readFile(new URL("_headers", demo), "utf8")).replaceAll(
  "\r\n",
  "\n",
);

for (const { name, highlighter } of hosts) {
  const directory = new URL(`${name}/`, demo);
  assert.ok(
    headers.includes(`/${name}/*\n  X-Robots-Tag: noindex`),
    `${name} is kept out of search results`,
  );
  const home = await readFile(new URL("index.html", directory), "utf8");
  for (const id of groups.flatMap(({ pages }) => pages)) {
    const route = id === "index" ? "" : `${id}/`;
    const where = `${name} /${route}`;
    const html = await readFile(
      new URL(`${route}index.html`, directory),
      "utf8",
    );
    assert.ok(prompts(html).length > 0, `${where} has a prompt`);
    assert.match(html, /<link[^>]*rel="[^"]*\bicon\b/, `${where} tab icon`);
    assert.ok(
      html.includes('href="https://github.com/ITZSHOAIB/remark-prompt"'),
      `${where} links to remark-prompt`,
    );
    const site = new URL(`https://demo.test/${name}/`);
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
      const { origin, pathname } = new URL(href, new URL(route, site));
      if (origin !== site.origin) continue;
      assert.doesNotMatch(
        pathname,
        /\/(fences|markdown|long|settings|headings)\//,
        `${where} links to no test page`,
      );
      const file = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
      await assert.doesNotReject(
        access(new URL(`.${file}`, demo)),
        `${where} link to ${href}`,
      );
    }
  }
  const markdown = await readFile(
    new URL("markdown/index.html", directory),
    "utf8",
  );
  const mdx = await readFile(new URL("fences/index.html", directory), "utf8");

  assert.deepEqual(
    prompts(markdown),
    [
      "Summarize **the work** in three bullets.",
      "Use the site's default service.",
    ],
    name,
  );
  assert.ok(
    markdown.includes('action="https://chatgpt.com/'),
    `${name} directive service`,
  );
  assert.ok(
    markdown.includes('action="https://cursor.com/link/prompt"'),
    `${name} configured service`,
  );

  // The prompt on this page has its own "Steps".
  const headings = await readFile(
    new URL("headings/index.html", directory),
    "utf8",
  );
  const links = [...headings.matchAll(/href="(#[^"]+)"/g)].map(([, id]) => id);
  assert.ok(links.includes("#before-the-prompt"), `${name} table of contents`);
  assert.match(
    headings,
    /<h2[^>]*\bid="steps"/,
    `${name} link to the page's own heading`,
  );
  for (const id of ["#write-a-post", "#rules", "#tone", "#steps-1"])
    assert.ok(!links.includes(id), `${name} lists no heading of a prompt`);

  const mdxPrompts = prompts(mdx);
  assert.equal(mdxPrompts.length, 6, name);
  assert.match(
    mdxPrompts[0],
    /^Add an example for <NAME> with the value \{var\}/,
    name,
  );
  assert.equal(
    mdxPrompts[1],
    "Keep the zero-width space: before\u200bafter.",
    name,
  );
  assert.equal(
    mdxPrompts[2],
    "Repeat this sentence. ".repeat(700).trimEnd(),
    name,
  );
  assert.equal(
    mdxPrompts[3],
    "Send this to the fixture's custom service.",
    name,
  );
  const [, customBlock] = mdx.split('data-prompt="Send this to the fixture');
  assert.ok(
    customBlock?.includes('action="https://assistant.example/ask"') &&
      customBlock.includes("Fixture assistant") &&
      /name="source"[^>]*value="docs"|value="docs"[^>]*name="source"/.test(
        customBlock,
      ),
    `${name} custom service`,
  );

  const basePath = `/${name}/`;
  for (const [route, html] of [
    ["/", home],
    ["/markdown/", markdown],
    ["/fences/", mdx],
  ]) {
    const page = `${name} ${route}`;
    assert.ok(html.includes(highlighter), `${page} host highlighter`);
    // A theme component would add its own classes or wrappers.
    assert.equal(
      html.match(
        /<details class="remark-prompt-details own-details"[^>]*><summary class="remark-prompt-title own-title"><span class="remark-prompt-label own-label">[^<]*<\/span><\/summary><div class="remark-prompt-body own-body">/g,
      )?.length,
      prompts(html).length,
      `${page} plain wrappers`,
    );
    assert.ok(
      await loadsAsset(
        html,
        directory,
        basePath,
        ".css",
        ".remark-prompt-copy",
      ),
      `${page} prompt CSS`,
    );
    assert.ok(
      await loadsAsset(html, directory, basePath, ".js", "data-copy-failed"),
      `${page} prompt client`,
    );
  }
  console.log(
    `${name}: shared Markdown and MDX routes, prompt CSS, and client bundle verified`,
  );
}
