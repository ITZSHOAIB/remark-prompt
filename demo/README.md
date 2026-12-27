# Live demo

The start page for `remark-prompt.sohab.dev`. `pnpm build:demo` puts it in
`demo-dist/` with the three sites from [fixtures](../fixtures/), and with the docs
from [site](../site/) under `/docs/`.

[landing.mjs](../fixtures/landing.mjs) builds the page with Vite and fills in the
parts marked `<!-- name -->` in [index.html](index.html):

- Every prompt block is made by the built package.
- The list of assistants comes from the [docs](../site/content/), so change it there.
- The script's size and the warning for a typo are made by the built package too.
- The settings a visitor can copy are the ones that made the block beside them.

After a full build, `node fixtures/landing.mjs` rebuilds only this page, but empties
`demo-dist/` first. Without the three sites, the frames on the page stay empty.

The chameleon is drawn by [chameleon.js](src/chameleon.js). `public/share.png`
shows a prompt block made by the package, so make a new one if the default look
changes. The fonts are under the [SIL Open Font License](public/OFL.txt).

## Set up Cloudflare Pages

Once, in the Cloudflare dashboard:

1. Create a Pages project and connect it to this GitHub repository.
2. Set the production branch to `main`, the framework preset to None, the build
   command to `pnpm build:demo`, and the output directory to `demo-dist`.
3. Add two environment variables, for production and preview: `NODE_VERSION` =
   `24`, and `PNPM_VERSION` = the version in `packageManager` in
   [package.json](../package.json). Pages doesn't read it from there.
4. Save and deploy. Open the `pages.dev` address and try each site.
5. Once `0.2.0` is on npm, add `remark-prompt.sohab.dev` under Custom domains.
   The page shows features that `0.1.0` doesn't have. Add it here before
   creating any DNS record by hand, or the address shows a 522 error.
6. Optional: under Settings > Build > Build watch paths, include `demo/*`,
   `fixtures/*`, `site/*`, `src/*`, `package.json` and `pnpm-lock.yaml`, so other changes
   don't start a build.

Each pull request then gets its own preview address.

[_worker.js](public/_worker.js) answers a docs page in Markdown when a request asks
for `text/markdown`. [_routes.json](public/_routes.json) says which addresses go
through it.

[_headers](public/_headers) keeps the three sites and every `pages.dev` address out of
search results.
