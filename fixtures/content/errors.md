---
title: Errors
description: What each error means, and how to fix it.
---

When we can't accept an email, the response has a status, a short `code` for your program, and a `message` for you:

```json
{
  "code": "missing_field",
  "message": "Add a subject."
}
```

## Status codes

| Status | Meaning | What to do |
| --- | --- | --- |
| `401` | The key is missing or wrong | Check `ACME_API_KEY`, and see [API keys](/api-keys/) |
| `403` | You can't send from this address | Add its domain to your project |
| `422` | A field is missing or wrong | Read the `message`, then fix the request |
| `429` | Too many requests | Wait for the time in `Retry-After`, then try again |
| `500` | Something broke on our side | Try again in a minute |

## Still stuck?

Copy this prompt, and paste your error into it:

```prompt title="Find out why my email failed" open gemini mistral perplexity
My request to the Acme Mail API failed. Help me find the cause before you suggest a fix.

**Status code:** <STATUS CODE>

**Response:** <PASTE THE RESPONSE>

- `401` means the API key is missing or wrong.
- `403` means the sending domain isn't added to the project.
- `422` means a field is missing or wrong. The `message` says which.
- `429` means too many requests. `Retry-After` says how long to wait.

Ask me one question at a time, then show me the smallest fix.
```

## Try again safely

Only try again after a `429` or a `500`. Send the same `Idempotency-Key` header each time, and we deliver the email once, however many times you ask.
