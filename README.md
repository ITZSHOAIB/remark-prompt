# remark-prompt

Write a prompt in your docs like any other Markdown. Your readers copy it in one click, or open it in Claude, ChatGPT, Cursor or another AI they already use.

````md
```prompt title="Add dark mode" open claude cursor
Add a dark mode toggle to `<PROJECT_NAME>`.

- Save the choice in `localStorage`
- Follow the system setting at first
```
````

![The block this makes, in light and dark: the title "Add dark mode", the prompt with its list, a switch between Prompt and Raw, and buttons for Copy, Claude and Cursor](https://raw.githubusercontent.com/ITZSHOAIB/remark-prompt/main/docs/images/prompt.png)

**[Try it live](https://remark-prompt.sohab.dev/)** · [Docs](https://remark-prompt.sohab.dev/docs/) · [Reference](https://remark-prompt.sohab.dev/docs/reference/)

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

## License

[MIT](https://github.com/ITZSHOAIB/remark-prompt/blob/main/LICENSE)
