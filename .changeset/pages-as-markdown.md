---
"remark-prompt": patch
---

Pages with a prompt now work in tools that turn pages into Markdown. Fumadocs 16 and older no longer fail with ``Cannot handle unknown node `promptElement` `` when `includeProcessedMarkdown` is on, and get the prompt back as it was written. `starlight-llms-txt` gets the title and the prompt once, without the text of the switch and the buttons.
