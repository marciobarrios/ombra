import type { Layer } from "./install";

/** Each framework Ombra is written for: its guide, and the file that shows a gallery in it. */
export type Framework = { name: string; path: string; layer?: Layer; file: string; title: string };

export const frameworks: readonly Framework[] = [
  { name: "React", path: "/docs/quick-start", file: "gallery.tsx", title: "gallery.tsx" },
  {
    name: "Svelte",
    path: "/docs/svelte",
    layer: "svelte",
    file: "svelte/gallery.svelte",
    title: "gallery.svelte",
  },
  { name: "Vue", path: "/docs/vue", layer: "vue", file: "vue/gallery.vue", title: "gallery.vue" },
  {
    name: "Solid",
    path: "/docs/solid",
    layer: "solid",
    file: "solid/gallery.tsx",
    title: "gallery.tsx",
  },
];
