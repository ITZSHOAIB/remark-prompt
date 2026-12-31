# remark-prompt for agents and contributors

A remark plugin that turns prompts in Markdown docs into blocks readers can copy or open in an AI service. Setup and pull requests: [CONTRIBUTING.md](CONTRIBUTING.md). Words to use, and to avoid: [GLOSSARY.md](GLOSSARY.md).

## Commands

| To | Run |
| --- | --- |
| Test while you work | `pnpm test:watch` |
| Run all unit tests | `pnpm test` |
| Update HTML snapshots, after a change you meant | `pnpm test -u` |
| Check types | `pnpm typecheck` |
| Lint and format | `pnpm lint:fix` |
| Build and check the package | `pnpm test:package` |
| Build and test the sites in a browser | `pnpm test:fixtures` (needs their dependencies, see [fixtures](fixtures/README.md)) |
| Describe a release | `pnpm changeset` |

## Module map

```text
Markdown → adapter → core → prompt block → adapter → HTML
```

`src/core/` knows no Markdown processor and no host:

- `transform.ts`: the plugin's options, and one transform per file. Start here.
- `syntax.ts` reads a fence or directive. `settings.ts` reads what one prompt sets for itself.
- `services.ts`: the presets, and how each link carries a prompt. `logos.ts` has the logos of the newer ones.
- `buttons.ts`, `layout.ts`, `excerpt.ts`: which buttons and views show, and how a long prompt is cut short.
- `preview.ts` reads the prompt as Markdown. `render.ts` makes the elements.
- `contract.ts`: every class and attribute in the HTML.

`src/adapters/` connects the core to a processor: `remark.ts`, `satteri.ts`, and `plain.ts`, which keeps our elements plain in MDX.

- `src/astro.ts` and `src/docusaurus.cts` add the stylesheet and script on those hosts.
- `src/client.ts` runs in the browser: copy, menus and view switching. `src/tooltip.ts` is part of it.
- `src/styles.css`, `src/themes/` and `src/icons/` become the published CSS in `scripts/copyAssets.mjs`.
- `site/` is the docs, `demo/` the landing page, and `fixtures/` the test sites.
- `examples/` are the starters people open on StackBlitz, or copy (Next.js can't load Fumadocs there). They use the published package, so they show a new option only after its release.

## Rules

Most are decisions with a record in `docs/adr/`. Read the record before you change one.

- **A prompt is copied exactly as written.** Never trim, format or fix it.
- **No raw HTML and no JSX component.** Blocks are mdast nodes with `data.hName` ([ADR 1](docs/adr/0001-real-elements-not-raw-html.md)).
- **The fence comes first.** Whatever works in a directive must work in a fence, and Mirrordown fences and Vocs directives must keep working ([ADR 2](docs/adr/0002-fence-first-and-syntax-compatibility.md)).
- **Prompt length is checked at build time,** not in the browser ([ADR 3](docs/adr/0003-copy-and-open-decided-at-build-time.md)).
- **Every code export has `types` and `default`,** and nothing else. CSS exports are plain paths ([ADR 4](docs/adr/0004-default-export-conditions.md)).
- **Classes, attributes and `--remark-prompt-*` variables are public.** Sites style them, so renaming one is a breaking change.
- **Every adapter gives the same block.** The snapshots in `test/__snapshots__/` pin the HTML. Read their diff before you update them.
- **Our styles are easy to override.** Keep the looks inside `:where()`, and take colors and fonts from the site.
- **It works without JavaScript, by keyboard and with a screen reader.** Only copying needs the script.
- **No new runtime dependency** without an issue first.

## Add a service

For your own site, [one option](https://remark-prompt.sohab.dev/docs/customize/assistants/) is enough. To make it a preset:

1. Open the service's link with a prompt that has line breaks, `&` and `#`. If the prompt arrives whole, put `{prompt}` in the URL. If not, leave it out, and the button copies the prompt first.
2. Add its id, name and URL to `src/core/services.ts`.
3. Add its logo to `src/core/logos.ts`, which puts it only on pages that show its button. (`src/icons/` goes into the stylesheet of every page, so it stays as it is.) Credit it in `src/icons/LICENSE` if it isn't from lobe-icons. If the logo has its own colors, add the id to the list in `src/core/buttons.ts`.
4. Run `pnpm test`. Update the lists in `test/services.test.ts` and `test/warnings.test.ts`.
5. Add it to `site/content/reference.mdx`, `site/content/writing-prompts.mdx` and `site/lib/playground.mjs`. No test catches the last two.
6. Correct the number of assistants in `README.md` and `demo/index.html`.
7. Add a minor changeset. In the pull request, say on which devices you opened the link.

## Add an adapter

A host that takes remark plugins needs no adapter, only a setup page (step 5). For a new Markdown processor:

1. Write `src/adapters/<processor>.ts`. Call `createTransform` once, then its result once per file, as `src/adapters/satteri.ts` does. Put no prompt logic here.
2. Export it from `src/<processor>.ts`, and add the entry to `exports` in `package.json` with `types` and `default`. Make the processor an optional peer dependency.
3. Add a helper to `test/helpers.ts`, and run the cases in `test/contract.test.ts` through it. The block must match the other adapters', apart from how characters are escaped and how the starting view is marked.
4. For a new host, add a site to `fixtures/` and its tests to `fixtures/browser.spec.mjs`.
5. Add `site/content/setup/<host>.mdx`, list it in `site/content/meta.json`, and link it from `README.md`.
6. Add a minor changeset.
