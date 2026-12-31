---
"remark-prompt": patch
---

Headings inside a prompt no longer count as headings of the page. On Astro and Starlight, and on sites with `rehype-slug`, they showed in the table of contents and took the page's ids, so a link to `#steps` could end up inside a prompt.

They are now `<div role="heading">` with the same level for screen readers, in our own sizes instead of the site's. To style them, use `.remark-prompt-preview [role="heading"]`.
