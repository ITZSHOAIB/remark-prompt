# remark-prompt

Write a prompt in your docs like any other Markdown. Your readers copy it in one click, or open it in Claude, ChatGPT, Cursor or another AI they already use.

````md
```prompt title="Send a welcome email" open claude cursor
Email new users of `<PROJECT_NAME>` when they sign up.

- Read the key from `ACME_API_KEY`
- Send it only once
```
````

![The Markdown above is typed and becomes a block titled "Send a welcome email", with buttons for Copy, Claude and Cursor. Copy is pressed, and the block says "Prompt copied."](https://raw.githubusercontent.com/ITZSHOAIB/remark-prompt/main/docs/images/demo.gif)

**[Try it live](https://remark-prompt.sohab.dev/)** · [Playground](https://remark-prompt.sohab.dev/docs/playground/) · [Docs](https://remark-prompt.sohab.dev/docs/) · [Reference](https://remark-prompt.sohab.dev/docs/reference/)

## Install

```sh
npm install remark-prompt
```

Then add it to your site. Each guide takes a few minutes:

- [Docusaurus](https://remark-prompt.sohab.dev/docs/setup/docusaurus/)
- [Starlight and Astro](https://remark-prompt.sohab.dev/docs/setup/starlight/)
- [Fumadocs](https://remark-prompt.sohab.dev/docs/setup/fumadocs/)
- [Nextra](https://remark-prompt.sohab.dev/docs/setup/nextra/)
- [Rspress](https://remark-prompt.sohab.dev/docs/setup/rspress/)
- [Anything else that uses remark or unified](https://remark-prompt.sohab.dev/docs/setup/unified/)

Want to try it first? Open a small docs site in your browser and edit its prompts: [Starlight](https://stackblitz.com/github/ITZSHOAIB/remark-prompt/tree/main/examples/starlight?file=src/content/docs/index.md), [Docusaurus](https://stackblitz.com/github/ITZSHOAIB/remark-prompt/tree/main/examples/docusaurus?file=docs/index.md) or [Fumadocs](https://stackblitz.com/github/ITZSHOAIB/remark-prompt/tree/main/examples/fumadocs?file=content/docs/index.mdx).

Or let your coding agent do it. Give it this prompt in your docs project:

```text
Add the remark-prompt plugin to this docs site, so I can write prompts in Markdown that readers copy or open in an AI.

**Set it up**

1. Find out which docs framework this site uses.
2. Find its setup page in https://remark-prompt.sohab.dev/llms.txt, read it, and follow it exactly.
3. Install `remark-prompt` with the package manager this project already uses.
4. Keep every plugin that is already there. Don't add a theme or colors: the block takes the look of the site.

**Try it**

1. Add a `prompt` fence to one page that explains a task. Its first line is `prompt title="A short title" open claude chatgpt`.
2. Build the site, and fix any error this change caused.
3. Look for warnings that start with `[remark-prompt]` in the build output.
4. Tell me which files you changed, and which page has the new block.
```

## Why use it

- **It looks like your docs.** The block picks up your site's fonts and colors, in light and dark, with nothing to set up.
- **A prompt can contain anything.** `<PROJECT_NAME>`, `{var}` and HTML show as you wrote them, and can't break an MDX page.
- **Nine assistants are built in,** and you can [add your own](https://remark-prompt.sohab.dev/docs/customize/assistants/) with one link.
- **It is light.** Plain HTML and CSS, with one small script for Copy and tooltips. There is no framework to load.
- **It is accessible.** Every button works by keyboard and has a full name for screen readers, and prompts open without JavaScript.
- **You can change all of it:** [themes](https://remark-prompt.sohab.dev/docs/customize/themes/), [colors](https://remark-prompt.sohab.dev/docs/customize/colors/), [buttons](https://remark-prompt.sohab.dev/docs/customize/buttons/), [layout](https://remark-prompt.sohab.dev/docs/customize/layout/) and every word.

## See it in real sites

The same prompts, on three sites you can click through: [Docusaurus](https://remark-prompt.sohab.dev/docusaurus/), [Starlight](https://remark-prompt.sohab.dev/starlight/) and [Fumadocs](https://remark-prompt.sohab.dev/fumadocs/).

## Learn more

- [Writing prompts](https://remark-prompt.sohab.dev/docs/writing-prompts/): titles, assistants, menus and long prompts
- [Reference](https://remark-prompt.sohab.dev/docs/reference/): every option, label, CSS variable and class
- [Report a problem or ask for something](https://github.com/ITZSHOAIB/remark-prompt/issues)

## Contributing

Ideas, bug reports and pull requests are welcome. [Start here](https://github.com/ITZSHOAIB/remark-prompt/blob/main/CONTRIBUTING.md).

## License

[MIT](https://github.com/ITZSHOAIB/remark-prompt/blob/main/LICENSE)
