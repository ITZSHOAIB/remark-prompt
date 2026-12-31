---
"remark-prompt": minor
---

Four more assistants are built in: `deepseek`, `doubao`, `kimi` and `qwen`. Kimi and Qwen open with the prompt filled in. DeepSeek and 豆包 (Doubao) copy it first. Their logos are in the block, only on pages that show them, so the stylesheet stays the same size.

The texts of the block in Simplified Chinese come with the package: `import zhCN from "remark-prompt/labels/zh-CN"`, then `labels: zhCN`.

If your site already adds one of these four with `customServices`, yours is still used, and its button now shows our logo. Turn that off with `icons`, for example `icons: { kimi: false }`.
