---
title: Send your first email
description: Get from an API key to a delivered email in about five minutes.
---

Use Acme Mail to send email from your app with one request. Follow the steps below, or give the prompt below to your assistant.

:::tip[Live example]
The prompt block below is built with [remark-prompt](https://github.com/ITZSHOAIB/remark-prompt). Try its buttons. Acme Mail is a made-up product.
:::

```prompt title="Add a welcome email" open claude chatgpt cursor
Add a welcome email to my app using the Acme Mail API.

**The API**

- Send a POST request to `https://api.acme.example/v1/emails`.
- Put the key from `ACME_API_KEY` in the `Authorization: Bearer` header.
- The JSON body needs `to`, `subject` and `text`.

**What to do**

1. Find where my app creates a new user.
2. Send the email after the user is saved.
3. If sending fails, log it and let the sign-up finish.

Write the code only. Acme Mail is a demo service, so don't call the API.
```

## Send a request

```js
await fetch("https://api.acme.example/v1/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.ACME_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    to: "ada@example.com",
    subject: "Welcome",
    text: "Thanks for signing up.",
  }),
});
```

## Fix a failed request

A `401` means the key is missing or wrong. A `422` means a field is missing. If you're still stuck, copy this prompt and paste your error into it:

```prompt title="Find out why my email failed" open gemini mistral perplexity
My request to the Acme Mail API failed. Help me find the cause before you suggest a fix.

**Status code:** <STATUS CODE>

**Response:** <PASTE THE RESPONSE>

- `401` means the API key is missing or wrong.
- `422` means `to`, `subject` or `text` is missing.

Ask me one question at a time, then show me the smallest fix.
```
