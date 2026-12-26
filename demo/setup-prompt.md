```prompt title="Add remark-prompt to my docs" open claude chatgpt cursor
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
