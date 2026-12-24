---
title: Move to Acme Mail
description: Switch from another email service one email at a time, with a way back.
---

You don't have to switch everything in one day. Run both services side by side, move one kind of email at a time, and keep the old one until the last email has moved.

## Plan the move

1. Add your domain to Acme Mail. Your old service keeps working.
2. Put all sending behind one function in your code.
3. Move the email that matters least, and watch it for a day.
4. Move the others one by one.
5. Remove the old service.

## Let an assistant do the typing

This prompt covers the whole move. It stops after each step, so you can check the work and test before it goes on:

```prompt title="Move my app to Acme Mail" open claude cursor chatgpt
Help me move this app from its current email service to Acme Mail. Work in small steps, and stop after each one so I can check it.

**About Acme Mail**

- Send a POST request to `https://api.acme.example/v1/emails`.
- Put the key from `ACME_API_KEY` in the `Authorization: Bearer` header.
- The JSON body needs `from`, `to` and `subject`, and either `text` or `template` with `values`.
- `202` means accepted. Anything else is an error with a `message`.

**Step 1: Look around**

1. Find every place that sends email, including background jobs and scripts.
2. For each one, note what triggers it, who gets it, and what happens if it fails.
3. Show me the list, and tell me which one is safest to move first.

**Step 2: One function for all email**

1. Add a `sendEmail` function that uses the current service.
2. Change every place from step 1 to call it.
3. Nothing should change for users yet. Run the tests to show it.

**Step 3: Add Acme Mail**

1. Teach `sendEmail` to use Acme Mail for the kinds of email named in `ACME_EMAILS`.
2. Every other kind keeps using the current service.
3. Add tests for both, and for an error from Acme Mail.

**Step 4: Move them**

1. Tell me how to move the first email with `ACME_EMAILS`, and what to watch in the logs.
2. When I say it works, give me the order for the rest.

**Step 5: Clean up**

1. When everything has moved, remove the old service, its package and its settings.
2. List any setting I have to delete by hand.

**Rules**

- Never print or commit a key.
- Keep the wording of every email.
- If something isn't clear, ask me instead of guessing.
- Acme Mail is a demo service, so use a fake server in tests and don't call the API.
```

## If something goes wrong

Take the email's name out of `ACME_EMAILS` and deploy. It goes back to your old service at once, and nothing is sent twice.
