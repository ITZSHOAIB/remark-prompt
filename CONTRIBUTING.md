# Contributing

Thanks for helping. Small fixes can go straight to a pull request. For a new option, a dependency or a change to the HTML, open an issue first, so nobody builds something that can't be merged.

## Set up

You need Node.js 22.12.0 or later (we use 24) and pnpm 10.34.5. Any pnpm 10 switches to that version by itself.

```sh
pnpm --filter . install
pnpm test
```

This installs only the package. The docs and test sites are larger, and [fixtures](fixtures/README.md) says how to run them.

## Make a change

1. Write a test that fails without your change.
2. Make it pass. [AGENTS.md](AGENTS.md) has the module map, the rules, and steps for adding a service or an adapter.
3. Update the docs in [site/content](site/content/) if people will notice the change.
4. Run the checks:

   ```sh
   pnpm lint
   pnpm typecheck
   pnpm test:coverage
   pnpm test:package
   ```

A commit runs most of these for you. GitHub also builds three docs sites and tests them in a browser, which takes about 20 minutes.

## Add a changeset

If the published package changes, run `pnpm changeset` and commit the file it makes. Until 1.0:

- **patch** for a fix
- **minor** for something new, or a breaking change

Write it for people who use the package. Docs, tests and tooling need no changeset.

## Snapshots

`test/__snapshots__/` holds the exact HTML. If a test there fails and you didn't mean to change the HTML, fix the code. If you did, run `pnpm test -u` and explain the difference in the pull request.

## Using AI

AI tools are welcome. Read and test what they write before you open the pull request, and answer the review yourself.

## Read more

- [Glossary](GLOSSARY.md): what we call things
- [Product scope](docs/prd.md) and [technical decisions](docs/adr/)
- [Security policy](SECURITY.md): report a vulnerability in private, not in an issue
