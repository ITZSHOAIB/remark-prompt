---
title: API keys
description: Create a key, keep it safe, and replace it without downtime.
---

Every request needs an API key. A key belongs to one project, and it can send email as soon as you create it.

## Pick a kind of key

| Kind | Starts with | What it does |
| --- | --- | --- |
| Test | `acme_test_` | Checks your request, and delivers nothing |
| Live | `acme_live_` | Delivers real email |

Use a test key on your own computer and in automated tests. Responses look the same with both.

## Keep it out of your code

Read the key from the environment, and never send it to the browser:

```sh title=".env"
ACME_API_KEY=your-test-key
```

Not sure whether a key has slipped into your project? Ask your assistant to look:

```prompt title="Find API keys in my code" claude cursor github-copilot
Check this project for secrets that shouldn't be in the code.

1. Look for API keys, tokens and passwords written in source files, config files and tests. Acme Mail keys start with `acme_test_` or `acme_live_`.
2. Check that `.env` files are ignored by Git, and that none is already committed.
3. Check that no key can reach the browser, for example through a public environment variable.

List what you find with the file and line, but show only the first eight characters of any key. Don't change anything until I say so.
```

## Replace a key

You can have two live keys at once, so you can replace one without missing an email:

1. Create a new live key.
2. Put it in your environment, and deploy.
3. Wait until the old key shows no use for an hour.
4. Delete the old key.

:::warning
If a key has leaked, delete it first and deploy second. A few failed emails cost less than someone else sending in your name.
:::
