---
title: Settings for one prompt
description: Prompts that set their own theme, layout, buttons and classes.
pagefind: false
---

## Default

```prompt title="Site prompt" open claude
Use the look of **the site**.
```

## Themes

```prompt title="Card prompt" open claude gemini theme=card
Use the look of **Card**.
```

:::prompt{title="Line prompt" open claude gemini theme=line .promo}
Use the look of **Line**.
:::

```prompt title="Minimal prompt" open claude gemini theme=minimal
Use the look of **Minimal**.
```

```prompt title="Terminal prompt" open claude gemini theme=terminal
Use the look of **Terminal**.
```

```prompt title="Default prompt" open claude theme=default
Use the look of **no theme**.
```

## Everything at once

```prompt title="Everything" open claude copy menu gemini cursor theme=card views=raw,prompt buttonsPosition=bottom excerpt=4 iconOnly class="promo wide"
Set up **Acme Mail** in this project.

- Read the current code first
- List every place that sends email
- Move the sender address to a setting
- Add the new client
- Replace the welcome email
- Replace the receipt email
- Remove the old client
- Remove its settings
- Add a test for each email
- Run the tests
- Show me a list of what changed
```
