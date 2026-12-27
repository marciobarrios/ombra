# @useombra/core

## 0.1.2

### Patch Changes

- b9359a2: A video opens and closes from its tile's poster, and so does any item whose `mediaRef` wraps its image. Before, the flying photo could show the browser's broken image icon, or nothing, until the slide's own image had loaded.

## 0.1.1

### Patch Changes

- 7d5ecd5: A finger pulls the viewer up or down to dismiss it from anywhere on a video with controls but the strip along its bottom edge, where the seek bar is. Before, a pull that started on the video did nothing.

## 0.1.0

### Minor Changes

- 1996535: First release: gallery state, geometry, gesture arbitration, the FLIP and View Transition morphs, and the viewer, slide track, pull and zoom controllers that Ombra's framework layers run on.
