---
title: Send your first email
description: Get from an API key to a delivered email in about five minutes.
---

Acme Mail sends email from your app with one request. Follow the steps below, or give this prompt to your coding assistant.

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

## Before you start

You need two things:

- An [API key](/api-keys/), saved as `ACME_API_KEY` in your environment.
- An address to send from. Until you add your own domain, use `hello@sandbox.acme.example`.

## Send a request

Send a POST request with the address, the subject and the text:

```js title="send.js"
const response = await fetch("https://api.acme.example/v1/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${process.env.ACME_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    from: "hello@sandbox.acme.example",
    to: "ada@example.com",
    subject: "Welcome",
    text: "Thanks for signing up.",
  }),
});

const { id } = await response.json();
```

## Check that it arrived

A `202` response means that we accepted the email. Keep its `id`, because it is how you look the email up later:

```json
{
  "id": "em_7Kd2p",
  "status": "queued"
}
```

Any other status is an error. See [Errors](/errors/) for what each one means.

## Next steps

- [Use a template](/templates/) instead of writing the text in your code.
- [Handle bounces](/bounces/) so you stop writing to addresses that don't exist.
