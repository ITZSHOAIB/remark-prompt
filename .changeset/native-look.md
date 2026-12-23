---
"remark-prompt": minor
---

Prompt blocks look like part of the site by default. They pick up the accent, borders and corners of Docusaurus, Starlight and Fumadocs, and have a new layout with the title and buttons in one bar. `--remark-prompt-*` variables change any of it; the README lists them.

The switch now says "Prompt" and "Raw" instead of "Preview" and "Markdown", and screen readers are told which view is open from the start. To keep the old words, set the `preview` and `markdown` labels.

If you restyled the block with your own CSS, check it after updating: `.remark-prompt-details` and `.remark-prompt-body` are now styled too.
