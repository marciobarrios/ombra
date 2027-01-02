---
"@useombra/web": patch
---

The custom elements stylesheet still registers `--ombra-pull-live` with `@property`, and importing `@useombra/web` registers it too. The registry items now register it from the copied root, so a second `shadcn add` no longer appends that rule to the global CSS.
