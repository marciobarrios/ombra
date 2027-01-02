---
"@useombra/core": patch
---

The core no longer starts `chrome-tap` with `"use client"`. Vite builds that bundle `@useombra/core` stop warning that the directive may not be preserved.
