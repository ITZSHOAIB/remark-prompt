---
"remark-prompt": minor
---

Buttons now have icons, including the logo of each built-in service. Set your own with the new `icons` option, turn them off with `icons: false`, or hide the text with `iconOnly`.

The new `buttons` option lists every button in order. Leave out `"copy"` to hide Copy, and put services in a drop-down with `{ menu: ["chatgpt", "cursor"] }`. In one prompt, write `menu` before the services that go in it.

Each service's button has a `data-service` attribute for styling. `copy` and `menu` can no longer be the id of a custom service.
