---
title: Handle bounces
description: Find out when an email can't be delivered, and stop sending to that address.
---

An email **bounces** when the other side refuses it. Sending again and again to addresses that bounce makes mail services trust you less, so your other emails land in spam.

## Two kinds of bounce

- **Hard:** the address doesn't exist. Stop sending to it.
- **Soft:** something is wrong for now, such as a full mailbox. We try again for 24 hours before we give up.

## Get told about them

Add a webhook in your project's settings. We send a POST request to it for each bounce:

```json
{
  "type": "email.bounced",
  "email": "em_7Kd2p",
  "to": "ada@example.com",
  "kind": "hard"
}
```

Answer with any `2xx` status within ten seconds. If you don't, we send the same event again, up to five times, so be ready to get one twice.

## Stop sending to bad addresses

Give this to your assistant to add the whole thing to your app:

```prompt title="Stop sending to addresses that bounce" open claude cursor chatgpt
Add bounce handling for Acme Mail to my app.

1. Add a POST route at `/webhooks/acme`. It gets JSON with `type`, `email`, `to` and `kind`.
2. Check the `Acme-Signature` header before you trust the request. It is an HMAC SHA-256 of the raw body, made with `ACME_WEBHOOK_SECRET`.
3. When `type` is `email.bounced` and `kind` is `hard`, mark that address as undeliverable.
4. Skip undeliverable addresses wherever my app sends email.
5. The same event can arrive twice, so make handling it again harmless.

Follow the patterns my app already uses for routes and tests, and add a test for each step.
```

:::note
A reader can fix a typo in their address. Clear the mark when someone changes theirs.
:::
