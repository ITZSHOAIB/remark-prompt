---
status: accepted
---

# Prompt blocks are real elements, and their wrappers bypass MDX component maps

A prompt block is built from mdast nodes that carry `data.hName` and `data.hProperties`. It is never `raw` HTML or a JSX component. MDX hosts reject or drop `raw` nodes, and a JSX component would need its own runtime on every host. `hName` nodes become real elements in unified, @mdx-js and Sätteri alike. Starlight's own asides use the same technique.

Inside MDX, every element also passes through the host's component map. On Docusaurus, that turns our `<details>` into its admonition-styled Details component. The wrapper elements (`details`, `summary`, `input`, `label`, `button`, `form`, and our `div`s) are therefore marked with `data._mdxExplicitJsx`, so MDX renders them as plain HTML. Only the nested `code` node goes through the host, so the Markdown view uses the site's own highlighter.

## The mechanism

A remark plugin can't set `_mdxExplicitJsx` directly, because mdast-util-to-hast copies only `hName`, `hProperties` and `hChildren` from mdast `data`. So the remark adapter turns the block's content into hast itself and puts it in `hChildren`, with the mark on each wrapper. Prism, Shiki and Expressive Code still highlight the code view.

- **The outer `div` isn't marked.** Only what is inside `hChildren` can be. Docusaurus, Starlight and Fumadocs don't replace `div`.
- **Docusaurus `.md` pages need one more step.** With `markdown.format` set to `detect` or `md`, Docusaurus re-parses these pages as HTML, which drops the mark. `remark-prompt/docusaurus` therefore also wraps the theme's `MDXComponents/Details`, and renders ours as a plain `<details>`. A site's own swizzled version still wins.
- **Sätteri is unchanged.** Its adapter still returns mdast. Its output is the same HTML, and Astro replaces elements only when a page passes its own components.

A separate rehype plugin was the alternative. It would cover Docusaurus `.md` pages too, but every site would have to add it as well as the remark plugin.

## Consequences

- `_mdxExplicitJsx` is a private MDX field. rehype-code-group depends on it as well. If MDX removes it, prompt blocks pick up host components again (a cosmetic regression, not a broken one), and the fixture e2e tests catch it.
- Behaviour only ever attaches to elements we own, never to the code block, because hosts replace the code block.
