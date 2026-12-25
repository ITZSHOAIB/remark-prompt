```prompt title="Add remark-prompt to my docs" open claude chatgpt cursor
Add the remark-prompt plugin to this docs site, so I can write prompt blocks in Markdown.

**Find out first**

1. Look at the config files and find the docs framework: Docusaurus, Astro or Starlight, Fumadocs, Nextra, Rspress, or a plain unified pipeline.
2. Find the setup page for that framework in https://remark-prompt.sohab.dev/llms.txt, read it, and follow it exactly.

**Set it up**

1. Install the package with the package manager this project already uses: `npm install remark-prompt`.
2. Add the Markdown transform to the config. Keep every plugin that is already there.
3. Load the stylesheet `remark-prompt/styles.css` and the script `remark-prompt/client`. On Docusaurus the plugin `remark-prompt/docusaurus` does both. On Astro the integration `remark-prompt/astro` does both.
4. Don't add a theme or any colors. The block takes the look of the site.

**Try it**

Add a `prompt` fence to one page that explains a task. Put `prompt title="A short title" claude chatgpt cursor` on the fence line, and the prompt itself inside the fence.

**Check it**

1. Build the site and fix any error that this change caused.
2. Look for warnings that start with `[remark-prompt]` in the build output.
3. Tell me which files you changed, and which page has the new block.
```
