# remark-prompt

Prompt blocks for Markdown and MDX docs. Readers can preview a prompt, read its Markdown, copy it, or open it in Claude, ChatGPT or Cursor.

````md
```prompt title="Add dark mode" claude cursor
Add a dark mode toggle to <PROJECT_NAME>.

- Store the choice in `localStorage`
- Respect `prefers-color-scheme` on first visit
```
````

It outputs real HTML elements, not raw HTML, so it works on MDX sites. It has been tested on Docusaurus, Fumadocs, Starlight on Astro (both Sätteri and unified), Nextra and Rspress.

- **No framework runtime.** Collapse uses `<details>`, the Prompt/Raw switch uses radio buttons and CSS, and the "Open in" buttons are plain forms. Only Copy, the tooltips and small touches need JavaScript: one small script that survives client-side navigation.
- **Your site's code style.** The Raw view is an ordinary code block, so your highlighter renders it (Prism, Shiki, Expressive Code).
- **Prompts can contain anything.** `<PROJECT_NAME>`, `{var}` and HTML show as written. The preview is parsed separately from the page, so it can't break MDX.

## Install

```sh
npm install remark-prompt
```

## Writing prompts

Use a `prompt` fence. Everything on the fence line after `prompt` is optional:

| Meta | Effect |
| --- | --- |
| `title="…"` | Summary text. Defaults to "Prompt". |
| `open` | Starts expanded. |
| a service id, such as `claude` or `gemini` | The "Open in" buttons to show, in order. See [Services](#services). Defaults to the site's [buttons](#buttons-and-the-menu). |
| `copy` | Puts Copy in this place among the services, as in `claude copy cursor`. Without it, Copy stays where the site has it. On its own, it is the only button. |
| `menu` | Puts the services after it in a drop-down menu, as in `claude menu chatgpt cursor`. |
| `theme`, `views`, `class` and others | The look and layout of this prompt. See [Settings for one prompt](#settings-for-one-prompt). |

### `:::prompt` directives

If your site uses [remark-directive](https://github.com/remarkjs/remark-directive), you can also write:

```md
:::prompt{title="Summarize" open chatgpt}
Summarize **this page** in three bullets.
:::
```

A `[label]` works as the title too: `:::prompt[Summarize]`.

> [!WARNING]
> **Prefer the fence in `.mdx` files.** MDX parses a directive's body as MDX before any plugin runs. A body containing `<NAME>` or `{var}` fails the build, and no plugin can prevent that. Some frameworks also compile `.mdx` a second time without your plugins: Nextra in dev, and Rspress for its `llms.txt` output (on by default). In both, even a clean `:::prompt{…}` fails. Fences are safe everywhere.
>
> Docusaurus parses `.md` files as MDX too, unless you set `markdown: { format: "detect" }`.

### Settings for one prompt

Give a prompt its own look and layout on the fence line. Everything you leave out stays as the site has it:

````md
```prompt title="Start here" open claude theme=card views=prompt buttonsPosition=bottom
Set up **Acme Mail** in this project, and send a test email.
```
````

![A prompt in the Card theme with its buttons below, after one with the site's look](docs/images/one-prompt.png)

| Setting | Values |
| --- | --- |
| `theme` | `card`, `line`, `minimal`, `terminal`, or `default` for the look without a theme. There is nothing to import. See [Themes](#themes). |
| `views` | `prompt`, `raw`, or both in order, as in `views=raw,prompt`. See [Layout](#layout). |
| `buttonsPosition` | `top` or `bottom`. |
| `excerpt` | How many lines of a long prompt show, or `false` for all of it. See [Shortened prompts](#shortened-prompts). |
| `iconOnly` | On its own, hides the text of every button that has an icon. `iconOnly=false` shows it. |
| `class` | Your own classes, as in `class="promo wide"`, to [style](#your-own-css) in your CSS. |

They work the same in a directive, where `{.promo}` is short for `class="promo"`:

```md
:::prompt{title="Start here" theme=card views=raw,prompt .promo}
Set up **Acme Mail** in this project.
:::
```

A wrong value, such as `theme=crad`, doesn't stop the build. It prints a warning, and the prompt keeps the site's setting.

## Setup

Each framework needs two things: the Markdown transform, and the stylesheet plus copy script (`remark-prompt/styles.css` and `remark-prompt/client`).

### Docusaurus

```js
// docusaurus.config.js
import remarkPrompt from "remark-prompt";

export default {
  plugins: ["remark-prompt/docusaurus"], // stylesheet and copy script
  presets: [
    [
      "classic",
      {
        docs: { remarkPlugins: [remarkPrompt] },
        blog: { remarkPlugins: [remarkPrompt] },
      },
    ],
  ],
};
```

Docusaurus already parses `:::` directives.

### Astro and Starlight

Astro 7's default Markdown processor is Sätteri:

```js
// astro.config.mjs
import { satteri } from "@astrojs/markdown-satteri";
import promptAssets from "remark-prompt/astro";
import { satteriPrompt } from "remark-prompt/satteri";

export default defineConfig({
  markdown: {
    processor: satteri({ mdastPlugins: [satteriPrompt()] }),
  },
  integrations: [starlight({ title: "Docs" }), promptAssets()],
});
```

With the unified processor (`@astrojs/markdown-remark`), use the remark plugin instead: `unified({ remarkPlugins: [remarkPrompt] })`. Starlight turns on `:::` directives for both.

### Fumadocs

```ts
// lib/source.ts (or source.config.ts)
import { applyMdxPreset } from "fumadocs-mdx/config";
import remarkDirective from "remark-directive"; // only for :::prompt
import remarkPrompt from "remark-prompt";

export const docs = defineDocs({
  docs: {
    mdxOptions: applyMdxPreset({
      remarkPlugins: (v) => [remarkDirective, ...v, remarkPrompt],
    }),
  },
});
```

Import `remark-prompt/styles.css` in your root layout. Load the copy script from a client component rendered in that layout:

```tsx
"use client";
import "remark-prompt/client";

export function PromptClient() {
  return null;
}
```

### Nextra

```js
// next.config.mjs
import nextra from "nextra";
import remarkDirective from "remark-directive"; // only for :::prompt
import remarkPrompt from "remark-prompt";

const withNextra = nextra({
  mdxOptions: { remarkPlugins: [remarkDirective, remarkPrompt] },
});

export default withNextra({});
```

Then add the stylesheet and client component as for Fumadocs.

> [!NOTE]
> Under Turbopack, Next.js's default bundler, Nextra rejects every remark plugin passed as a function ("does not have serializable options"). Build with `next build --webpack` and `next dev --webpack`.

### Rspress

```ts
// rspress.config.ts
import { createRequire } from "node:module";
import remarkDirective from "remark-directive"; // only for :::prompt
import remarkPrompt from "remark-prompt";

const require = createRequire(import.meta.url);

export default defineConfig({
  markdown: { remarkPlugins: [remarkDirective, remarkPrompt] },
  globalStyles: require.resolve("remark-prompt/styles.css"),
  globalUIComponents: [path.join(__dirname, "components/PromptClient.tsx")],
});
```

Here `PromptClient.tsx` is a component that imports `remark-prompt/client` and returns `null`.

### Any unified pipeline

```js
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkPrompt from "remark-prompt";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

const html = await unified()
  .use(remarkParse)
  .use(remarkPrompt)
  .use(remarkRehype)
  .use(rehypeStringify)
  .process(markdown);
```

## Services

The ids match [Mirrordown](https://github.com/mirrordown/mirrordown)'s, so existing fences keep working. List the ones you want on the fence line, or set defaults with the `services` or `buttons` option.

A mistyped id doesn't stop the build. The prompt shows the other services it names, or the defaults if there are none, and the build prints a warning:

```text
[remark-prompt] docs/setup.md:12:1 Unknown service "cursro". Known services: chatgpt, claude, cursor, …
```

With Sätteri the warning names the file but not the line. An unknown id in the `services` option does stop the build.

| Id | Button | What it does |
| --- | --- | --- |
| `claude` | Claude | Opens `claude.ai/new` with the prompt filled in; the reader sends it |
| `chatgpt` | ChatGPT | Opens ChatGPT with the prompt filled in; the reader sends it |
| `cursor` | Cursor | Opens `cursor.com/link/prompt` with the prompt filled in |
| `github-copilot` | GitHub Copilot | Opens Copilot with the prompt filled in; the reader sends it |
| `grok` | Grok | Opens Grok with the prompt filled in; the reader confirms before it sends |
| `copilot` | Microsoft Copilot | Copies the prompt, then opens Copilot |
| `gemini` | Gemini | Copies the prompt, then opens Gemini |
| `mistral` | Le Chat | Copies the prompt, then opens Le Chat |
| `perplexity` | Perplexity | Copies the prompt, then opens Perplexity |

The last four can't take a prompt in the link, so their button copies it and opens the service, and a message tells the reader to paste it. That needs the [client script](#setup), as Copy does, so without JavaScript these buttons are hidden.

### Long prompts

Services cut off or refuse links that are too long. Above 8,000 characters, counted after URL encoding, any service's button copies the prompt and opens the service without it. Spaces, line breaks and non-English letters take more than one character each once encoded.

To change a service's limit, set `maxLength` on it under `customServices`. This also works for a preset:

```ts
remarkPrompt({
  customServices: {
    chatgpt: { label: "ChatGPT", url: "https://chatgpt.com/?prompt={prompt}", maxLength: 14000 },
  },
});
```

### Custom services

`customServices` adds a service, or replaces a preset with the same id. Write the service's link as a template and put `{prompt}` where the prompt goes:

```ts
remarkPrompt({
  customServices: {
    // A query value becomes a GET form. Other parameters are kept.
    kagi: { label: "Kagi", url: "https://kagi.com/assistant?q={prompt}&internet=true" },
    // The path or the fragment becomes a link with the prompt URL-encoded.
    lovable: { label: "Lovable", url: "https://lovable.dev/#prompt={prompt}" },
    // No `{prompt}`: copy the prompt, then open the page.
    local: { label: "Team chat", url: "https://chat.example.com/" },
    // Replace a preset.
    claude: { label: "Claude", url: "https://claude.ai/new?q={prompt}" },
  },
});
```

````md
```prompt kagi lovable
Explain this page.
```
````

- `url` must be `http` or `https`, with at most one `{prompt}`, and not in the host.
- In a query, `{prompt}` must be a whole value (`?q={prompt}`), not part of one (`?q=ask-{prompt}`).
- Ids use letters, digits, `-` and `_`. `copy`, `menu`, `open`, `title`, `class` and the [settings for one prompt](#settings-for-one-prompt) are reserved.
- `maxLength` is the longest prompt the link may carry, in URL-encoded characters. The default is 8,000; see [Long prompts](#long-prompts).
- Above the limit, the service opens at `url` without the prompt: its query value or the whole fragment is dropped. A template with `{prompt}` in the path opens the site's root.
- A bad template fails the build and names the service.

## Buttons and the menu

`buttons` lists every button to show, in order. Services inside `menu` go in one drop-down menu:

```ts
remarkPrompt({
  buttons: ["copy", "claude", { menu: ["chatgpt", "cursor", "gemini"] }],
});
```

- Leave out `"copy"` to hide Copy. Services that need the prompt copied still copy it, and so does any service when the prompt is [too long](#long-prompts).
- Use `buttons` or `services`, not both. `services: ["claude"]` is short for `buttons: ["copy", "claude"]`.
- A prompt that names services replaces the site's list. Copy stays first, last or hidden, as on the site, unless the prompt names `copy` too.
- The menu's button shows the logos of its first three services, and how many more there are. On a phone it shows only the logos, so that the buttons fit on one row. [Icons and logos](#icons-and-logos) says how to change that.
- The menu closes when the reader picks a service, clicks outside it or presses Escape, and it opens without JavaScript. Browsers without [popovers](https://developer.mozilla.org/docs/Web/API/Popover_API) show its buttons in the row.

### Icons and logos

Copy, the menu and each built-in service have an icon. To change that:

```ts
remarkPrompt({
  icons: {
    claude: false, // no icon on this button
    chatgpt: "/icons/chat.svg", // your own, in the color of the text
    kagi: { src: "/icons/kagi.svg", fullColor: true }, // your own, as it is
  },
  iconOnly: ["copy"], // hide the text on these buttons, or `true` for all
});
```

- `icons: false` turns them all off.
- Start an address with `/`, `https:` or `data:image/`, and include your site's base path. An icon in the text color from another domain needs CORS headers.
- On the menu's button, `menu: false` leaves only the text, and your own image replaces the logos. A service without an icon only counts towards the number.
- An icon-only button keeps its full name for screen readers and in a tooltip. Inside the menu, the text always stays.
- Touch screens have no hover, so readers there see only the icon. Keep the text on buttons whose icon they may not know.

### Tooltips

Icon-only buttons, and buttons that copy the prompt before they open a service, show their full name in a tooltip. It appears on hover and on keyboard focus, and Escape closes it. The [client script](#setup) adds it. Without the script, or in browsers without popovers, the browser's own tooltip shows on hover instead, as it does in the menu.

To hide it, add `.remark-prompt-tooltip { display: none; }` to your CSS.

The logos are trademarks of their owners. They only show which service a button opens, and don't mean that its owner endorses this plugin or your site. Some owners limit how their logos are used, for example [Anthropic](https://www.anthropic.com/legal/trademark-guidelines), [OpenAI](https://openai.com/brand/) and [Google](https://about.google/brand-resource-center/guidance/), so check their rules for your site. The drawings are from [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT).

## Layout

By default, the buttons are beside the title, and a switch above the prompt changes between two views: Prompt, as your readers see it, and Raw, its exact Markdown. To change that:

```ts
remarkPrompt({
  buttonsPosition: "bottom", // below the prompt; "top" is the default
  views: ["raw", "prompt"], // the views to show, in order
});
```

![Buttons below the prompt, in light and dark](docs/images/buttons-below.png)

- With `"bottom"`, a closed prompt keeps its buttons under the title, so readers can still copy it in one click.
- The first view listed opens first.
- With one view, such as `views: ["prompt"]`, there is no switch, and the other view isn't in the page. Copy and every service still use the exact text.
- With one view, the default message after a failed copy no longer mentions the Raw view. If you set `labels.copyFailed` yourself, check that it still fits.

## Shortened prompts

A long prompt opens to its first 12 lines, with a "Show all" button under them. Copy and every service still get the whole prompt. To change how many lines show, or to always show everything:

```ts
remarkPrompt({
  excerpt: 8, // or `false` for all of it
});
```

- A prompt is shortened only if that hides about 6 lines or more. This is worked out from the length of its text when your site is built, so the page doesn't move while it loads. Some prompts are long only on a phone, and are shortened only there.
- The Prompt and Raw views are judged separately, because long lines wrap in one and scroll in the other.
- It works without JavaScript. With the [client script](#setup), "Show less" also keeps your readers' place on the page, and finding a word in the hidden part with the browser's search opens the prompt.
- Screen readers can always read all of it, and an open prompt prints in full.
- If you leave out our stylesheet, set `excerpt: false` or style the button yourself.

## Options

```ts
remarkPrompt({
  services: ["claude", "chatgpt"], // default "Open in" buttons
  // buttons: ["copy", "claude", "chatgpt"], // or every button; see Buttons and the menu
  icons: {}, // change or turn off icons
  iconOnly: false,
  excerpt: 12, // lines of a long prompt to show, or `false` for all; see Shortened prompts
  buttonsPosition: "top", // or "bottom"; see Layout
  views: ["prompt", "raw"], // the first one opens first; see Layout
  classes: {}, // add your own classes to any part; see Your own classes
  customServices: {}, // add services or replace presets; see Services
  labels: {
    title: "Prompt",
    preview: "Prompt", // the switch: the rendered prompt
    markdown: "Raw", // and its exact Markdown
    copy: "Copy",
    showAll: "Show all", // the button under a long prompt
    showLess: "Show less",
    menu: "Open in", // the menu's button
    open: "Open in {service}", // accessible name of each service button
    copyAndOpen: "Copy the prompt and open {service}", // the same, when it copies first
    view: "View", // accessible name of the Prompt/Raw switch
    copied: "Prompt copied.",
    pasteInto: "Prompt copied. Paste it into {service}.",
    // With one view: "Couldn't copy the prompt. Open it and copy the text."
    copyFailed: "Couldn't copy the prompt. Select and copy it from the Raw view.",
  },
});
```

`satteriPrompt()` takes the same options.

## Styling

The block looks like part of your site with no setup. It uses your fonts and text color, and picks up the accent, borders and corners of Docusaurus, Starlight and Fumadocs, in light and dark. On other sites it is neutral.

To change it, set any of these in your CSS, on `:root` or on `.remark-prompt`:

| Variable | Changes |
| --- | --- |
| `--remark-prompt-accent` | The Copy button, the selected view and the focus outline |
| `--remark-prompt-border` | The color of borders |
| `--remark-prompt-border-width` | The border around the block |
| `--remark-prompt-divider` | The width of the line under the title and buttons |
| `--remark-prompt-line` | The width of a line down the side. None by default |
| `--remark-prompt-line-color` | Its color. Your accent by default |
| `--remark-prompt-radius` | Corners |
| `--remark-prompt-button-radius` | The corners of the buttons |
| `--remark-prompt-shadow` | A shadow around the block. None by default |
| `--remark-prompt-font` | The font of the title, buttons, menu and tooltip |
| `--remark-prompt-space` | Space at the sides and around the prompt |
| `--remark-prompt-background` | Behind the whole block |
| `--remark-prompt-header-background` | Behind the title and buttons |
| `--remark-prompt-button-background` | Service buttons |
| `--remark-prompt-button-border` | Their borders |
| `--remark-prompt-button-color` | Their text |
| `--remark-prompt-copy-background` | The Copy button |
| `--remark-prompt-copy-color` | Its text |
| `--remark-prompt-menu-background` | The drop-down menu |
| `--remark-prompt-menu-color` | Its text |
| `--remark-prompt-tooltip-background` | The tooltip |
| `--remark-prompt-tooltip-color` | Its text |

Give every size a unit, even `0px`.

If you set colors, keep at least 4.5:1 contrast between each text color and its background, and 3:1 between the accent and the page.

### Themes

The block looks native without a theme. For a different look, import one of these four. Each keeps your site's own colors, in light and dark:

**Card**: raised, with round corners, pill buttons and a solid Copy button.

![The Card theme in light and dark](docs/images/theme-card.png)

**Line**: no box, a line in your accent down the side, and quiet buttons.

![The Line theme in light and dark](docs/images/theme-line.png)

**Minimal**: no box, one thin line under the title, and quiet buttons.

![The Minimal theme in light and dark](docs/images/theme-minimal.png)

**Terminal**: square, with your code font in the header and a solid Copy button.

![The Terminal theme in light and dark](docs/images/theme-terminal.png)

Import it at the top of your site's own CSS file. On Docusaurus that is the `customCss` file, on Starlight a file listed in `customCss`, and on Fumadocs `global.css`:

```css
@import "remark-prompt/themes/card.css";
/* or one of these:
@import "remark-prompt/themes/line.css";
@import "remark-prompt/themes/minimal.css";
@import "remark-prompt/themes/terminal.css"; */
```

To adjust a theme, set any variable from the table above. Your settings win over the theme, whichever loads first:

```css
:root {
  --remark-prompt-radius: 0.5rem;
}
```

A theme that [one prompt](#settings-for-one-prompt) picks with `theme=card` is stronger. It replaces the site's theme, and wins over what you set on `:root` for the variables that themes use. What you set on `.remark-prompt`, or on a class of that prompt, still wins.

Keep them outside `@layer`, because CSS in a layer always loses to CSS that isn't in one.

A theme is only a list of those variables, so you can make your own the same way. This one has a thick border and a solid Copy button in your colors:

```css
:root {
  --remark-prompt-border-width: 2px;
  --remark-prompt-border: currentColor;
  --remark-prompt-button-radius: 99rem;
  --remark-prompt-copy-background: #1d4ed8;
  --remark-prompt-copy-color: #fff;
}
```

### Your own classes

To use classes your site already has, such as those of a design system, add them to any part:

```ts
remarkPrompt({
  classes: {
    copy: "btn btn-primary",
    service: "btn",
    title: "font-display",
  },
});
```

- The parts are `root`, `details`, `title`, `body`, `views`, `view`, `viewPreview`, `viewMarkdown`, `preview`, `source`, `long`, `more`, `showAll`, `showLess`, `actions`, `copy`, `service`, `menu`, `menuText`, `logos`, `menuList`, `icon` and `status`. An unknown one stops the build. [Your own CSS](#your-own-css) says what each one is.
- Our classes stay. Yours win for colors, padding, corners and text size if your CSS loads after ours.
- `service`, `more` and `view` go on what your readers click: the button or link, "Show all", and the name of the view.
- **Tailwind 4** puts its classes in a layer, and CSS in a layer loses to ours. Add `!` to each one, as in `copy: "bg-blue-700! text-white!"`. Tailwind must also see the file they are written in, so add it with `@source` if it is outside your site's code.
- A shortened prompt keeps the space at its sides. To change that, use `body` or `--remark-prompt-space`.
- If your site colors every link on hover, as Docusaurus does, that also wins over your class on a service that is a link. Set the color for `:hover` too.

For one prompt, use [`class`](#settings-for-one-prompt) on the fence line.

### Your own CSS

For anything else, style the parts themselves, or leave out the stylesheet and write your own. The parts are:

- `.remark-prompt-details`, `.remark-prompt-title` and `.remark-prompt-body`
- `.remark-prompt-views`, `.remark-prompt-preview`, `.remark-prompt-source`
- `.remark-prompt-long`, on a view that opens shortened. `[data-narrow]` marks one that is long only on a phone
- `.remark-prompt-more`, a `<details>` around the "Show all" button, with its two texts in `.remark-prompt-show-all` and `.remark-prompt-show-less`. Style the button as `.remark-prompt-more > summary`
- `.remark-prompt-view`, `.remark-prompt-view-preview` and `.remark-prompt-view-markdown`, the switch's radio buttons. They are visually hidden, so style the label after each one instead
- `.remark-prompt[data-buttons="bottom"]`, a block with its buttons below the prompt
- `.remark-prompt[data-prompt-theme="card"]`, a block that picked its own theme
- `.remark-prompt-actions`, `.remark-prompt-copy` (`[data-copied]` for two seconds after a copy), `.remark-prompt-service` (a form, a link, or a button, by service). Each has a `data-service` with its id, so `[data-service="claude"]` styles one
- `.remark-prompt-menu`, `.remark-prompt-menu-list` and `.remark-prompt-icon`
- `.remark-prompt-menu-text` and `.remark-prompt-logos`: the words and the logos on the menu's button
- `.remark-prompt-tooltip`, at the end of the page and only while it shows
- `.remark-prompt-status`, the message after copying; empty until then, and read out by screen readers

The text is stored once, in the `data-prompt` attribute on `.remark-prompt`.

## License

MIT
