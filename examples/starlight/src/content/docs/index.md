---
title: Try remark-prompt
---

Every block on this page is a prompt written in Markdown. Open `src/content/docs/index.md`, change something, and the page updates.

## Copy it, or open it in an AI

The words after `prompt` are the buttons. Add `cursor` or `gemini` to the first line, or take one away.

```prompt title="Plan a welcome email" open claude chatgpt
Plan a welcome email for new users of `<PROJECT_NAME>`.

- Keep it under 100 words
- Give them **one** thing to do next
```

## Put anything in it

Your readers copy the prompt exactly as you wrote it, with its placeholders and code.

```prompt title="Add the welcome email" open cursor claude
Send a welcome email when someone signs up for `<PROJECT_NAME>`.

1. Read the key from `ACME_API_KEY`. Never write it in the code.
2. Send the email once, even if the sign-up is retried.
3. Add a test, then show me the diff.
```

## Just a copy button

```prompt copy title="Review my email"
Review this email as a new user would. Tell me what is unclear, then suggest a shorter version.
```

Next, see [everything you can write](https://remark-prompt.sohab.dev/docs/writing-prompts/) and [how to change the look](https://remark-prompt.sohab.dev/docs/customize/themes/).
