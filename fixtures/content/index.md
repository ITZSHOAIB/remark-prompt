---
title: Prompts in your docs
description: A live demo of remark-prompt. One Markdown file, built into three docs frameworks.
---

Each block below is a `prompt` fence in a Markdown file. The same file is built with Docusaurus, Starlight and Fumadocs, and each site styles it with its own fonts, colors and code theme.

## Open it in an assistant

These buttons open the assistant with the prompt filled in. Nothing is sent until you send it.

```prompt title="Add remark-prompt to my docs" open claude chatgpt cursor
Add remark-prompt to this docs site.

1. Check which framework the site uses.
2. Install the `remark-prompt` package.
3. Follow the setup for that framework: https://github.com/ITZSHOAIB/remark-prompt#setup
4. Add a prompt block to <PAGE>, then check that **Copy** works.

Don't change any other page.
```

## Copy it, then paste

Some assistants can't take a prompt from a link. Their buttons copy the prompt and open the assistant, ready for you to paste.

```prompt title="Review a docs page" open gemini mistral perplexity
Read the docs page I paste below as someone new to the project.

- List every term it uses before explaining it.
- Point out steps that can't be followed as written.
- Suggest a shorter first paragraph.

Quote the exact sentence for each point.
```

## What the author writes

````md
```prompt title="Review a docs page" open gemini mistral perplexity
Read the docs page I paste below as someone new to the project.
```
````
