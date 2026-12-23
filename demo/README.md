# Live demo

The start page for `remark-prompt.sohab.dev`. `pnpm build:demo` puts it in
`demo-dist/` with the three sites from [fixtures](../fixtures/).

## Set up Cloudflare Pages

Once, in the Cloudflare dashboard:

1. Create a Pages project and connect it to this GitHub repository.
2. Set the production branch to `main`, the framework preset to None, the build
   command to `pnpm build:demo`, and the output directory to `demo-dist`.
3. Add two environment variables, for production and preview: `NODE_VERSION` =
   `24`, and `PNPM_VERSION` = the version in `packageManager` in
   [package.json](../package.json). Pages doesn't read it from there.
4. Save and deploy. Open the `pages.dev` address and try each site.
5. Under Custom domains, add `remark-prompt.sohab.dev`. Add it here before
   creating any DNS record by hand, or the address shows a 522 error.
6. Optional: under Settings > Build > Build watch paths, include `demo/*`,
   `fixtures/*`, `src/*`, `package.json` and `pnpm-lock.yaml`, so other changes
   don't start a build.

Each pull request then gets its own preview address.

[_headers](_headers) keeps the three sites and every `pages.dev` address out of
search results.
