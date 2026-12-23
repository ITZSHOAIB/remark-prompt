# remark-prompt

## 0.2.0

### Minor Changes

- [#15](https://github.com/ITZSHOAIB/remark-prompt/pull/15) [`b38e83b`](https://github.com/ITZSHOAIB/remark-prompt/commit/b38e83be8cff11e60749c7e9c0ec5846feb3d93b) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - Add `customServices` and the Mirrordown service presets. Each service is now a link template: `{prompt}` in a query value becomes a GET form that keeps the other parameters, in the path or fragment it becomes a link, and with no `{prompt}` the button copies the prompt and opens the page. New presets: `github-copilot`, `grok`, `copilot`, `gemini`, `mistral` and `perplexity`. Fences and directives can name custom ids. An invalid template, or an unknown id in the `services` option, now fails the build.
  
  **Breaking for TypeScript users:** the exported `services` object now holds `{ label, url }` templates instead of `{ label, action, field }`, and `ServiceId` also accepts custom ids. The HTML for the existing `claude`, `chatgpt` and `cursor` forms is unchanged.

## 0.1.0

### Minor Changes

- [`b7feaa8`](https://github.com/ITZSHOAIB/remark-prompt/commit/b7feaa85dd54fe4eb5a5b9d3193c9164ddf12906) Thanks [@ITZSHOAIB](https://github.com/ITZSHOAIB)! - First release: ```` ```prompt ```` fences and `:::prompt` directives become prompt blocks with a preview, a Markdown view, Copy, and "Open in Claude / ChatGPT / Cursor". Ships the remark plugin, a Sätteri adapter (`remark-prompt/satteri`), an Astro integration (`remark-prompt/astro`), a Docusaurus plugin (`remark-prompt/docusaurus`), the copy script and a stylesheet.
