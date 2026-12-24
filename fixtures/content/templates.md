---
title: Use a template
description: Write an email once, then fill in the details when you send it.
---

A template keeps the words of an email out of your code. Your team can fix a typo without a deploy, and every email looks the same.

## Create a template

A template has a name, a subject and a body. Words in double curly brackets are filled in when you send:

```json title="welcome.json"
{
  "name": "welcome",
  "subject": "Welcome to {{product}}",
  "text": "Hi {{name}}, your account is ready."
}
```

Send it to `/v1/templates` once. Sending it again with the same name replaces it.

## Send it

Name the template, and pass a value for each word in brackets:

```js title="welcome.js"
await acme("/v1/emails", {
  to: "ada@example.com",
  template: "welcome",
  values: { product: "Lighthouse", name: "Ada" },
});
```

If a value is missing, we refuse the email with a `422`, so nobody gets "Hi {{name}}".

## Move your own emails

If your emails are written in your code today, an assistant can turn them into templates for you to check:

```prompt title="Turn my emails into templates" open claude menu chatgpt cursor gemini
Turn the emails written in this project's code into Acme Mail templates.

- Make one JSON file for each email in `emails/`, with `name`, `subject` and `text`.
- Keep the wording exactly as it is.
- Replace each part that changes with a short name in double curly brackets, such as `{{name}}`.
- Leave the sending code as it is for now.

When you're done, show me a table with each template, the names it uses, and the file the email came from.
```

## Limits

| What | Limit |
| --- | --- |
| Templates in a project | 200 |
| Names in one template | 50 |
| Size of one template | 100 KB |
