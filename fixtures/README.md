# Host fixtures

Run these commands from the repository root with Node 24.

```sh
pnpm --filter '@remark-prompt/fixture-*...' install --frozen-lockfile
pnpm test:fixtures
```

`pnpm build:demo` builds the package and the three sites, then puts them in
`demo-dist/` with the start page from [demo](../demo/). The tests run against that
folder, and it is what gets deployed.

| Host | Address |
| --- | --- |
| Docusaurus | `/docusaurus/` |
| Starlight via Sätteri | `/starlight/` |
| Fumadocs | `/fumadocs/` |

Each site is built from the same pages in [content](content/). Visitors see the
demo docs, for a made-up product called Acme Mail. [pages.mjs](pages.mjs) sets
their order and groups in every sidebar. Keep their prompts realistic. Write links
between them as `[Errors](/errors/)`. [prepare.mjs](prepare.mjs) adds the site's
path where it is needed, and the line at the end of each page.

The other pages are only for tests, and the demo doesn't link to them:

- `markdown/` tests the Markdown directive and the default service.
- `fences/` tests fences in MDX.
- `long/` tests which prompts get shortened.
- `settings/` tests what one prompt can set for itself.
- `raw-first/`, `prompt-only/` and `raw-only/` test the layouts in
  [options.mjs](options.mjs), all with the prompts from `layout.md`.
- `chinese/` tests the Chinese texts, and the assistants whose logo is in the block.

[options.mjs](options.mjs) sets the default service, registers the custom ones, and
gives every part a class of its own, such as `own-copy`, for the tests to style.

The logo in [brand](brand/) and Acme Mail's colors are the same on every site. The
colors are set only through each framework's own CSS variables, so the prompt
blocks pick them up as they would on any other site.

Each site's own CSS imports the Card theme, but only for print. That tests the
import, and the demo keeps its default look.

`fences.mdx` names a mistyped service, `cursro`, on purpose. [build.mjs](build.mjs)
clears each host's cache, builds it, and fails unless the build prints the
warning for it.

## Browser tests

`pnpm test:fixtures` ends with the browser tests: Playwright and axe on all three
built sites. To run only those against sites you have already built:

```sh
pnpm test:browser
pnpm test:browser -g "starlight.*copies"
```

They use an installed Chrome and download nothing. Set `E2E_BROWSER_CHANNEL` to
use another browser, for example `msedge`. Requests to anything but the local
server get a stub page, so no real service is contacted.

Playwright grants clipboard access and always reports the page as focused. After
changing how copy-and-open works, also try it by hand in a normal browser window.

## Starters

[starters.mjs](starters.mjs) copies each site in [examples](../examples) out of this
repo, installs it with npm and builds it, as someone who opens it would:

```sh
node fixtures/starters.mjs starlight
```
