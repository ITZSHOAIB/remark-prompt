# Host fixtures

Run these commands from the repository root with Node 24.

```sh
pnpm --filter '@remark-prompt/fixture-*...' install --frozen-lockfile
pnpm test:fixtures
```

| Host | Base path | Static output |
| --- | --- | --- |
| Docusaurus | `/docusaurus/` | `docusaurus/build/` |
| Starlight via S?tteri | `/starlight/` | `starlight/dist/` |
| Fumadocs | `/fumadocs/` | `fumadocs/out/` |

Each build copies both pages from [content](content/) into the host's content
directory. The home page exercises the Markdown directive, and `fences/`
exercises the MDX fences. [options.mjs](options.mjs) sets the default service
and registers the custom one.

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
