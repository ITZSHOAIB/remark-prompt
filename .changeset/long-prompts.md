---
"remark-prompt": minor
---

Long prompts no longer go in a service's link. Above 8,000 URL-encoded characters, or a service's own `maxLength`, the button copies the prompt and opens the service without it.

Readers now get a message after copying: that the prompt was copied, which service to paste it into, or that copying failed. Screen readers announce it. Five new `labels` translate it and the related names: `copyAndOpen`, `view`, `copied`, `pasteInto` and `copyFailed`. Without JavaScript, copy-and-open buttons are hidden.

The HTML has a new `.remark-prompt-status` element after the buttons.
