# remark-prompt

## 0.3.1

### Patch Changes

- [#98](https://github.com/ITZSHOAIB/remark-prompt/pull/98) [`959b5a2`](https://github.com/ITZSHOAIB/remark-prompt/commit/959b5a26f2190f62e1ef7d329f5eac197e09587a) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Headings inside a prompt no longer count as headings of the page. On Astro and Starlight, and on sites with `rehype-slug`, they showed in the table of contents and took the page's ids, so a link to `#steps` could end up inside a prompt.
  
  They are now `<div role="heading">` with the same level for screen readers, in our own sizes instead of the site's. To style them, use `.remark-prompt-preview [role="heading"]`.

## 0.3.0

### Minor Changes

- [#94](https://github.com/ITZSHOAIB/remark-prompt/pull/94) [`983b1dc`](https://github.com/ITZSHOAIB/remark-prompt/commit/983b1dc4c73555a721d1443fe507320c133bfd32) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Four more assistants are built in: `deepseek`, `doubao`, `kimi` and `qwen`. Kimi and Qwen open with the prompt filled in. DeepSeek and 豆包 (Doubao) copy it first. Their logos are in the block, only on pages that show them, so the stylesheet stays the same size.
  
  The texts of the block in Simplified Chinese come with the package: `import zhCN from "remark-prompt/labels/zh-CN"`, then `labels: zhCN`.
  
  If your site already adds one of these four with `customServices`, yours is still used, and its button now shows our logo. Turn that off with `icons`, for example `icons: { kimi: false }`.

## 0.2.2

### Patch Changes

- [#91](https://github.com/ITZSHOAIB/remark-prompt/pull/91) [`4b56341`](https://github.com/ITZSHOAIB/remark-prompt/commit/4b5634148598d8fe3e9c02aedbbf227d7a1ae114) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - A long link or name in a prompt now wraps on a narrow screen. Before, the end of it was cut off.

## 0.2.1

### Patch Changes

- [#89](https://github.com/ITZSHOAIB/remark-prompt/pull/89) [`b8f6154`](https://github.com/ITZSHOAIB/remark-prompt/commit/b8f61548739a91abf7e1c0f6ec60c978cb48f985) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - The spacing is even everywhere: the title and the buttons share one middle in any font, the header has the same space above and below its title on a phone, and lists and buttons keep the block's own space around them. Bullets on Fumadocs stay inside the block, and the arrow lines up with the text below.
  
  A title that doesn't fit beside the buttons now gets a row of its own. With four or more buttons, a phone shows only the assistants' logos beside Copy, so they stay on one row. Each keeps its name for screen readers and in a tooltip.
  
  The words of the title and of each button are now in a `span` with the class `remark-prompt-label`, which `classes` can add to as `label`.

- [#89](https://github.com/ITZSHOAIB/remark-prompt/pull/89) [`b8f6154`](https://github.com/ITZSHOAIB/remark-prompt/commit/b8f61548739a91abf7e1c0f6ec60c978cb48f985) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Pages with a prompt now work in tools that turn pages into Markdown. Fumadocs 16 and older no longer fail with ``Cannot handle unknown node `promptElement` `` when `includeProcessedMarkdown` is on, and get the prompt back as it was written. `starlight-llms-txt` gets the title and the prompt once, without the text of the switch and the buttons.

## 0.2.0

### Minor Changes

- [#37](https://github.com/ITZSHOAIB/remark-prompt/pull/37) [`f16548d`](https://github.com/ITZSHOAIB/remark-prompt/commit/f16548d57b27decf3e623c118024bb4c8d4b8cf0) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Buttons now have icons, including the logo of each built-in service. Set your own with the new `icons` option, turn them off with `icons: false`, or hide the text with `iconOnly`.
  
  The new `buttons` option lists every button in order. Leave out `"copy"` to hide Copy, and put services in a drop-down with `{ menu: ["chatgpt", "cursor"] }`. In one prompt, write `menu` before the services that go in it.
  
  Each service's button has a `data-service` attribute for styling. `copy` and `menu` can no longer be the id of a custom service.

- [#24](https://github.com/ITZSHOAIB/remark-prompt/pull/24) [`7c82f11`](https://github.com/ITZSHOAIB/remark-prompt/commit/7c82f11613dad6faf25cc4ec6ac06e863b48a932) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Add `customServices` and the Mirrordown service presets. Each service is now a link template: `{prompt}` in a query value becomes a GET form that keeps the other parameters, in the path or fragment it becomes a link, and with no `{prompt}` the button copies the prompt and opens the page. New presets: `github-copilot`, `grok`, `copilot`, `gemini`, `mistral` and `perplexity`. Fences and directives can name custom ids. An invalid template, or an unknown id in the `services` option, now fails the build.
  
  **Breaking for TypeScript users:** the exported `services` object now holds `{ label, url }` templates instead of `{ label, action, field }`, and `ServiceId` also accepts custom ids. The HTML for the existing `claude`, `chatgpt` and `cursor` forms is unchanged.

- [#39](https://github.com/ITZSHOAIB/remark-prompt/pull/39) [`d28cfae`](https://github.com/ITZSHOAIB/remark-prompt/commit/d28cfae223e61823e15cd59036d19430ad15bc39) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Icon-only buttons, and buttons that copy the prompt before they open a service, now show their name in a tooltip that matches your site. Unlike the browser's own, it also appears on keyboard focus and closes with Escape. Set its colors with `--remark-prompt-tooltip-background` and `--remark-prompt-tooltip-color`.

- [#47](https://github.com/ITZSHOAIB/remark-prompt/pull/47) [`7b41703`](https://github.com/ITZSHOAIB/remark-prompt/commit/7b41703049df236143e9a71f483ba0ab9e661875) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Two new options change the layout. `buttonsPosition: "bottom"` puts the buttons below the prompt. `views` lists the views to show, and the first one opens first: `["raw", "prompt"]` opens on Raw, and `["prompt"]` shows no switch and leaves the raw text out of the page.

- [#28](https://github.com/ITZSHOAIB/remark-prompt/pull/28) [`a188f24`](https://github.com/ITZSHOAIB/remark-prompt/commit/a188f245108a16454678c176f1d567681c6ea786) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Long prompts no longer go in a service's link. Above 8,000 URL-encoded characters, or a service's own `maxLength`, the button copies the prompt and opens the service without it.
  
  Readers now get a message after copying: that the prompt was copied, which service to paste it into, or that copying failed. Screen readers announce it. Five new `labels` translate it and the related names: `copyAndOpen`, `view`, `copied`, `pasteInto` and `copyFailed`. Without JavaScript, copy-and-open buttons are hidden.
  
  The HTML has a new `.remark-prompt-status` element after the buttons.

- [#58](https://github.com/ITZSHOAIB/remark-prompt/pull/58) [`570d792`](https://github.com/ITZSHOAIB/remark-prompt/commit/570d7929cac6addff036dbfc5d4c2f58415b8498) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - The menu's button now shows the logos of its first three services and how many more there are, instead of the "open" icon. On a phone it shows only the logos. `icons: { menu: false }` leaves only the text.

- [#35](https://github.com/ITZSHOAIB/remark-prompt/pull/35) [`afe090e`](https://github.com/ITZSHOAIB/remark-prompt/commit/afe090ec8b361609d24c7f2c82b3b64b28e41f64) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Prompt blocks look like part of the site by default. They pick up the accent, borders and corners of Docusaurus, Starlight and Fumadocs, and have a new layout with the title and buttons in one bar. `--remark-prompt-*` variables change any of it; the docs list them.
  
  The switch now says "Prompt" and "Raw" instead of "Preview" and "Markdown", and screen readers are told which view is open from the start. To keep the old words, set the `preview` and `markdown` labels.
  
  If you restyled the block with your own CSS, check it after updating: `.remark-prompt-details` and `.remark-prompt-body` are now styled too.

- [#49](https://github.com/ITZSHOAIB/remark-prompt/pull/49) [`ffbd858`](https://github.com/ITZSHOAIB/remark-prompt/commit/ffbd8588e8b9e169027ff94b8d773009abed9675) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - A prompt can now have its own look and layout, on the fence line or in a directive: `theme=card`, `views=raw,prompt`, `buttonsPosition=bottom`, `excerpt=8`, `iconOnly` and `class="promo"`. `copy` among the services puts Copy in that place. A wrong value prints a warning and keeps the site's setting.
  
  These names, `theme`, `views`, `buttonsPosition`, `excerpt`, `iconOnly` and `class`, can no longer be the id of a custom service.

- [#49](https://github.com/ITZSHOAIB/remark-prompt/pull/49) [`ffbd858`](https://github.com/ITZSHOAIB/remark-prompt/commit/ffbd8588e8b9e169027ff94b8d773009abed9675) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - The new `classes` option adds your own classes to any part, such as `{ copy: "btn btn-primary" }`. One class that loads after our stylesheet is now enough to change the colors, padding, corners and text size of any button.

- [#30](https://github.com/ITZSHOAIB/remark-prompt/pull/30) [`dc451a5`](https://github.com/ITZSHOAIB/remark-prompt/commit/dc451a5c83e8d89303584b17b566caa7bd2ded4c) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Prompt blocks stay plain HTML on MDX sites, so a theme's own components no longer replace them. On Docusaurus, a prompt is no longer drawn as a blue alert box. Code, links and lists inside a prompt still use your site's components.
  
  Fumadocs search no longer indexes unrelated text from the top of the page for each prompt.

- [#32](https://github.com/ITZSHOAIB/remark-prompt/pull/32) [`0c0caf2`](https://github.com/ITZSHOAIB/remark-prompt/commit/0c0caf2aae60689d3a1e9ada687548bd5e2236b5) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - The Preview/Markdown switch now shows which view is open, including when a prompt first opens. The labels are the switch, with the current one underlined, and the radio buttons themselves are hidden from sight but still work by keyboard.

- [#43](https://github.com/ITZSHOAIB/remark-prompt/pull/43) [`5ebec9a`](https://github.com/ITZSHOAIB/remark-prompt/commit/5ebec9a03cd91461a5670708e6eb0ee67bb707de) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - A long prompt now opens to its first 12 lines, with a "Show all" button. Copy and every service still get the whole prompt. Set another number of lines with `excerpt`, or `excerpt: false` to always show all of it. The button's texts are `labels.showAll` and `labels.showLess`.

- [#41](https://github.com/ITZSHOAIB/remark-prompt/pull/41) [`f63b3da`](https://github.com/ITZSHOAIB/remark-prompt/commit/f63b3da65be0f3ee5c946f1fca983476ac9c7948) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Four themes change the whole look of prompt blocks with one import: `remark-prompt/themes/card.css`, `line.css`, `minimal.css` and `terminal.css`. They keep your site's colors in light and dark, and your own `--remark-prompt-*` settings win over them.
  
  New variables, for themes or on their own: `--remark-prompt-border-width`, `--remark-prompt-divider`, `--remark-prompt-line`, `--remark-prompt-line-color`, `--remark-prompt-button-radius`, `--remark-prompt-shadow` and `--remark-prompt-font`.

- [#22](https://github.com/ITZSHOAIB/remark-prompt/pull/22) [`b447baa`](https://github.com/ITZSHOAIB/remark-prompt/commit/b447baa6aad9bc361eea1d0424935993fd06492f) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Warn when a fence or directive names an unknown service, instead of ignoring it silently. The build carries on and prints the id, the file and the known services; the remark plugin adds the line and column. The remark plugin also adds the warning to the file's messages, and the Sätteri plugin reports it through `ctx.report`.

### Patch Changes

- [#47](https://github.com/ITZSHOAIB/remark-prompt/pull/47) [`7b41703`](https://github.com/ITZSHOAIB/remark-prompt/commit/7b41703049df236143e9a71f483ba0ab9e661875) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - On Docusaurus, clicking the left edge of the first view's name no longer picks the other view.

- [#71](https://github.com/ITZSHOAIB/remark-prompt/pull/71) [`cccd4a6`](https://github.com/ITZSHOAIB/remark-prompt/commit/cccd4a66d0529b6454d19f9656f5b3070c5bb65e) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - On Nextra, bullets and numbers in a prompt no longer sit on the block's border.

- [#65](https://github.com/ITZSHOAIB/remark-prompt/pull/65) [`c5bc03b`](https://github.com/ITZSHOAIB/remark-prompt/commit/c5bc03b3a49644da74b3415c065cf74cd92ead75) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Screen readers no longer say "section" before the buttons that open an assistant, such as "Open in Claude".

- [#72](https://github.com/ITZSHOAIB/remark-prompt/pull/72) [`71f9803`](https://github.com/ITZSHOAIB/remark-prompt/commit/71f9803d7cabd58b25f1c770fce34bb8cbf95437) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - `remark-prompt/satteri` now also works with Sätteri 0.12.

- [#69](https://github.com/ITZSHOAIB/remark-prompt/pull/69) [`1f7624f`](https://github.com/ITZSHOAIB/remark-prompt/commit/1f7624fae2b85281b40b426240d526ca67c964c8) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Starlight sites on Astro 7.5.3 load the prompt block's styles again. `remark-prompt/astro` now also adds them to pages that come from other Astro integrations, and no change to your config is needed.

## 0.1.0

### Minor Changes

- [`b7feaa8`](https://github.com/ITZSHOAIB/remark-prompt/commit/b7feaa85dd54fe4eb5a5b9d3193c9164ddf12906) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - First release: ```` ```prompt ```` fences and `:::prompt` directives become prompt blocks with a preview, a Markdown view, Copy, and "Open in Claude / ChatGPT / Cursor". Ships the remark plugin, a Sätteri adapter (`remark-prompt/satteri`), an Astro integration (`remark-prompt/astro`), a Docusaurus plugin (`remark-prompt/docusaurus`), the copy script and a stylesheet.
