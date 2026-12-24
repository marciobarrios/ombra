import type { Guide, GuideSection } from "./guides";
import { layerItems, ombraVueRegistry } from "./install";

/** The Vue layer (MAR-776): installing it in Vite and Nuxt projects, and using it. */

const itemSections: readonly GuideSection[] = layerItems("vue").map((item) => ({
  id: item.name,
  title: item.name,
  blocks: [
    { kind: "text", text: item.description },
    { kind: "install", item: item.name, layer: "vue" },
  ],
}));

export const vue: Guide = {
  slug: "vue",
  title: "Vue and Nuxt",
  description:
    "The same lightbox in Vue 3 components, for Vite and Nuxt projects. The shadcn-vue CLI copies them into your project, on the same npm core as the React version.",
  sections: [
    {
      id: "requirements",
      title: "Requirements",
      blocks: [
        {
          kind: "list",
          items: [
            "Vue 3.5 or later, Tailwind CSS 4 and TypeScript 5 or 6. `vue-tsc` does not run on TypeScript 7 yet.",
            "Nuxt 4, in a Nuxt project.",
            "[shadcn-vue](https://www.shadcn-vue.com/docs/installation) 2.9 or later, set up in the project. Its `init` command writes `components.json`.",
          ],
        },
      ],
    },
    {
      id: "nuxt",
      title: "Set up Nuxt",
      blocks: [
        {
          kind: "text",
          text: "Skip what your project already has. In a project from `npm create nuxt@latest`, add Tailwind CSS:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npm install -D tailwindcss @tailwindcss/vite typescript vue-tsc",
        },
        {
          kind: "code",
          lang: "css",
          title: "app/assets/css/tailwind.css",
          text: '@import "tailwindcss";',
        },
        {
          kind: "code",
          lang: "tsx",
          title: "nuxt.config.ts",
          text: `import tailwindcss from "@tailwindcss/vite";

export default defineNuxtConfig({
  css: ["~/assets/css/tailwind.css"],
  vite: { plugins: [tailwindcss()] },
});`,
        },
        {
          kind: "text",
          text: "Keep the other options your config has. Then set up shadcn-vue, which reads the `@` alias from the files `nuxt prepare` writes:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: ["npx nuxt prepare", "npx shadcn-vue@latest init"].join("\n"),
        },
        {
          kind: "text",
          text: "The components render on the server and hydrate in the browser, so a page needs no `<ClientOnly>` around them and no `ssr: false`. Nuxt imports them by itself, so you can leave out the component imports in the examples on this page.",
        },
      ],
    },
    {
      id: "vite",
      title: "Set up Vite",
      blocks: [
        {
          kind: "text",
          text: "In a project from `npm create vite@latest my-app -- --template vue-ts`, add Tailwind CSS:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npm install -D tailwindcss @tailwindcss/vite",
        },
        {
          kind: "text",
          text: 'Replace the template\'s `src/style.css` with one line, `@import "tailwindcss";`. Then add the plugin and an `@` alias, which shadcn-vue needs and the template does not have:',
        },
        {
          kind: "code",
          lang: "tsx",
          title: "vite.config.ts",
          text: `import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), vue()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
});`,
        },
        {
          kind: "text",
          text: "Add the same alias to `compilerOptions` in both `tsconfig.json`, where the CLI reads it, and `tsconfig.app.json`, where `vue-tsc` does:",
        },
        {
          kind: "code",
          lang: "json",
          title: "tsconfig.json and tsconfig.app.json",
          text: `"paths": {
  "@/*": ["./src/*"]
}`,
        },
        { kind: "text", text: "Then set up shadcn-vue:" },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npx shadcn-vue@latest init",
        },
      ],
    },
    {
      id: "install",
      title: "Install Ombra",
      blocks: [
        {
          kind: "text",
          text: "Start with the gallery recipe. It brings the `ombra` parts with it:",
        },
        { kind: "install", item: "ombra-gallery", layer: "vue" },
        {
          kind: "list",
          items: [
            "The files go in an `ombra` folder inside your `components` folder: `src/components/ombra`, or `app/components/ombra` in Nuxt. They are yours to edit.",
            "The CLI adds `@useombra/core`, `@ui-sdk/core`, `@ui-sdk/vue` and `cn` to your `package.json`.",
            "It adds Ombra's rules to your global CSS file. Keep them: pull to dismiss and the morphs need them.",
            "UI SDK, which the dialog is built on, is in beta, and your package manager may save it with a caret range. Pin both `@ui-sdk` packages to the exact version it installed, so an update cannot bring a breaking beta.",
          ],
        },
      ],
    },
    {
      id: "gallery",
      title: "Render a gallery",
      blocks: [
        {
          kind: "text",
          text: "Each photo needs a stable `id`, alt text, a file for the viewer and a smaller one for the grid, and its intrinsic size. These point at files under `public/photos`; use your own.",
        },
        { kind: "file", file: "vue/photos.ts", title: "photos.ts" },
        {
          kind: "text",
          text: "Pass them to `OmbraGallery`, in a Nuxt page or any component:",
        },
        { kind: "file", file: "vue/gallery.vue", title: "gallery.vue" },
      ],
    },
    {
      id: "layouts",
      title: "Layouts and the album",
      blocks: [
        {
          kind: "text",
          text: "`OmbraBento` and `OmbraMosaic` replace the gallery's grid. `OmbraAlbum` is the other recipe: one cover that opens every photo. Each is an item of its own, listed [below](#items).",
        },
        { kind: "file", file: "vue/layouts.vue", title: "layouts.vue" },
      ],
    },
    {
      id: "parts",
      title: "Compose the parts",
      blocks: [
        {
          kind: "text",
          text: "The recipes are written from the same parts you can use yourself:",
        },
        { kind: "file", file: "vue/lightbox.vue", title: "lightbox.vue" },
      ],
    },
    {
      id: "differences",
      title: "What differs from React",
      blocks: [
        {
          kind: "text",
          text: "The parts keep their names, their nesting, `data-slot`s, data attributes and CSS variables, and behave the same. [Anatomy](/docs/anatomy), [Styling](/docs/styling), [Behaviour](/docs/behaviour) and the [API reference](/docs/api) are written for React, so read their JSX, props, refs and hooks with these differences in mind:",
        },
        {
          kind: "list",
          items: [
            "Each part is the default export of its own file, such as `ombra-trigger.vue`.",
            "Classes go in `class`, not `className`.",
            "Control the root with `v-model:open`, `v-model:active-id` and `v-model:payload`. To refuse a change, bind the prop and answer its `update:` event yourself.",
            "Parts take no `render` prop. To change the element a part renders, edit its copied file.",
            "`OmbraSlides` passes an `index` and an `itemId` to its default slot, and renders it only for the slides near view.",
            "State comes from `useOmbraRoot()` in `ombra-context.ts`: read `gallery.phase` and `gallery.activeId` in a component inside `OmbraRoot`, without destructuring `gallery`. A layout of your own reads the photos with `useOmbraGalleryItems()`, a ref.",
            "There are no `ombra-zoom` and `ombra-morph` items. `OmbraZoom` comes with `ombra`, and the helpers under both are in `@useombra/core`.",
            "Deep links (`OmbraHistory`) are React only for now. Control `active-id` and `open` on `OmbraRoot` to keep the photo in the URL yourself.",
          ],
        },
      ],
    },
    {
      id: "items",
      title: "Every item",
      blocks: [
        {
          kind: "text",
          text: "The Vue items have the React items' names, under `/r/vue/`. To install them by name, as in `npx shadcn-vue@latest add @ombra/ombra-gallery`, add Ombra's registry to `components.json`:",
        },
        {
          kind: "code",
          lang: "json",
          title: "components.json",
          text: `"registries": ${JSON.stringify(ombraVueRegistry, null, 2)}`,
        },
      ],
    },
    ...itemSections,
    {
      id: "upgrading",
      title: "Upgrading",
      blocks: [
        {
          kind: "list",
          items: [
            "Fixes to the gestures, morphs and zoom arrive with `npm update @useombra/core`.",
            "Each copied file ends with a line naming the Ombra release and the item it came from. To take a newer one, commit your work, run the add command again with `--overwrite`, and put your own edits back from the diff. shadcn-vue 2.9 has no `--diff` yet.",
            "Each time you add `ombra`, shadcn-vue 2.9 appends its `@property --ombra-pull-live` rule to your global CSS again. The copies are identical and harmless; delete the extra ones.",
          ],
        },
      ],
    },
  ],
};
