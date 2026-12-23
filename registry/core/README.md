# @useombra/core

The framework-free behaviour behind [Ombra](https://www.useombra.dev), a lightbox for photos and videos: gallery state, gesture arbitration, the open and close morphs, the slide track, pull to dismiss and zoom. It has no dependencies.

This package is for people who write a framework layer. To add a lightbox to a React app, use the [shadcn registry](https://www.useombra.dev/docs).

```ts
import { createViewer } from "@useombra/core/viewer";
```

- Every module has its own subpath, and there is no root export. A module that isn't in `exports` is private.
- The doc comments on each controller's types say what a layer must give it and when to call its methods. They are part of the contract that versions cover.
- Before 1.0, a breaking change raises the minor version and everything else raises the patch.
- It needs TypeScript 5 or later and runs in browsers that support ES2022.
