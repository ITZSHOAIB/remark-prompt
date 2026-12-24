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

Each site is built from the same four pages in [content](content/):

- `index.md` is the demo page visitors see. Keep its prompts realistic.
- `markdown.md` tests the Markdown directive and the default service.
- `fences.mdx` tests fences in MDX.
- `long.mdx` tests which prompts get shortened.

The test pages are at `markdown/`, `fences/` and `long/`, and the demo doesn't link
to them. [options.mjs](options.mjs) sets the default service and registers the custom
ones.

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
