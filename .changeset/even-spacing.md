---
"remark-prompt": patch
---

The spacing is even everywhere: the title and the buttons share one middle in any font, the header has the same space above and below its title on a phone, and lists and buttons keep the block's own space around them. Bullets on Fumadocs stay inside the block, and the arrow lines up with the text below.

A title that doesn't fit beside the buttons now gets a row of its own. With four or more buttons, a phone shows only the assistants' logos beside Copy, so they stay on one row. Each keeps its name for screen readers and in a tooltip.

The words of the title and of each button are now in a `span` with the class `remark-prompt-label`, which `classes` can add to as `label`.
