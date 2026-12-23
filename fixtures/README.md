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
