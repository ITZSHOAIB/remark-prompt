---
"remark-prompt": minor
---

Warn when a fence or directive names an unknown service, instead of ignoring it silently. The build carries on and prints the id, the file and the known services; the remark plugin adds the line and column. The remark plugin also adds the warning to the file's messages, and the Sätteri plugin reports it through `ctx.report`.
