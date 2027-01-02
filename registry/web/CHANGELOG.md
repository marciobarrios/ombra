# @useombra/web

## 0.1.1

### Patch Changes

- 658b98b: Going to another photo with a thumbnail, an arrow or a key no longer loops between two photos in Safari on macOS. The track keeps its snap points during a short glide, and a glide the browser sends back jumps to its photo instead of starting again for ever.
- b7cac83: The custom elements stylesheet still registers `--ombra-pull-live` with `@property`, and importing `@useombra/web` registers it too. The registry items now register it from the copied root, so a second `shadcn add` no longer appends that rule to the global CSS.
- 4d3afd7: `labels` on `<ombra-gallery>` and `<ombra-album>` can translate the "carousel" and "slide" screen reader descriptions. English stays the default.
- Updated dependencies [bf7c71b]
- Updated dependencies [658b98b]
  - @useombra/core@0.1.3

## 0.1.0

### Minor Changes

- 5ce0bd3: First release: the viewer, its parts and the gallery, bento, mosaic and album recipes as custom elements, with a CDN build, a stylesheet for pages without Tailwind and an import for pages with it. `labels` puts the recipes' own text in another language.

### Patch Changes

- Updated dependencies [b9359a2]
  - @useombra/core@0.1.2
