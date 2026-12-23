# Copy-and-open is decided at build time, per service

Every service accepts only a limited prompt length in its link, and few document it. The limits first planned were 14,000 characters for Claude, 10,000 encoded for Cursor and 8,000 encoded for the rest. None was confirmed on phones, where links often open an app.

On an Android phone in December 2026, the ChatGPT app received prompts of 8,000 and 14,000 encoded characters in full, and Claude, Grok and Cursor also showed the end of the test prompt. GitHub Copilot and iPhone are untested, and [prompts have been reported dropped on iPhone](https://github.com/ITZSHOAIB/remark-prompt/issues/5#issuecomment-7350812444).

When the plugin builds the page, it measures each prompt's encoded length for each service, using the encoding that service's link actually uses:
- **A template with `{prompt}` in the query** becomes a GET form. Each other query parameter becomes its own hidden input, because a form drops the `action`'s query string. Its length is measured as a form encodes it: `URLSearchParams`, with CRLF line breaks.
- **A template with `{prompt}` in the hash or path** (Lovable's `#prompt=`) can't be a form. It becomes an `<a>`, measured with `encodeURIComponent`.

Every service's limit is 8,000 encoded characters, overridable with `maxLength`. A limit that is too high can lose part of a prompt; one that is too low costs the reader a paste.

Above its limit, a service becomes a copy-and-open button: the client script copies the prompt and opens the service's URL without it. Fixed query parameters are kept. The whole fragment is dropped, and a template with the prompt in its path opens the site's root, since the rest of the URL may mean nothing without the prompt. A service whose URL has no `{prompt}` always uses copy-and-open.

## Considered options

- **Decide in the browser:** rejected. It needs the same encoding rules shipped to the client, and it hides the result from the build, so the HTML snapshot couldn't show it.
- **A higher default for services thought to accept more:** rejected until it is confirmed on Android and iPhone. A site can raise one service with `maxLength`.
- **Submitting a too-long prompt anyway without JavaScript:** rejected. It may arrive cut off without anyone noticing.

## Consequences

Copy-and-open needs the client script, so without JavaScript its button is hidden, and a too-long prompt has no service button. The reader can still select it in the Markdown view.
