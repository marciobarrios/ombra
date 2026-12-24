import type { Guide, GuideSection } from "./guides";
import { layerItems } from "./install";

/** The Svelte layer (MAR-746): installing it in Vite and SvelteKit projects, and using it. */

const itemSections: readonly GuideSection[] = layerItems("svelte").map((item) => ({
  id: item.name,
  title: item.name,
  blocks: [
    { kind: "text", text: item.description },
    { kind: "install", item: item.name, layer: "svelte" },
  ],
}));

export const svelte: Guide = {
  slug: "svelte",
  title: "Svelte and SvelteKit",
  description:
    "The same lightbox in Svelte 5 components, for Vite and SvelteKit projects. The shadcn-svelte CLI copies them into your project, on the same npm core as the React version.",
  sections: [
    {
      id: "requirements",
      title: "Requirements",
      blocks: [
        {
          kind: "list",
          items: [
            "Svelte 5.57 or later, Tailwind CSS 4 and TypeScript 5 or 6. `svelte-check` does not run on TypeScript 7 yet.",
            "[shadcn-svelte](https://www.shadcn-svelte.com/docs/installation) 1.8 or later, set up in the project. Its `init` command writes `components.json`.",
          ],
        },
      ],
    },
    {
      id: "sveltekit",
      title: "Set up SvelteKit",
      blocks: [
        {
          kind: "text",
          text: "Create a project with Tailwind CSS, then set up shadcn-svelte in it. Skip what your project already has.",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: [
            "npx sv create my-app --template minimal --types ts --add tailwindcss",
            "cd my-app",
            "npx shadcn-svelte@latest init",
          ].join("\n"),
        },
        {
          kind: "text",
          text: "SvelteKit 3 projects name `src/lib` `#lib`, and earlier ones `$lib`. Give `init` the one your project uses. The examples on this page import from `$lib`, so in a `#lib` project write `#lib/components/ombra/…` instead.",
        },
        {
          kind: "text",
          text: "The components render on the server and hydrate in the browser, so a page needs no `ssr = false` and no `onMount` around them.",
        },
      ],
    },
    {
      id: "vite",
      title: "Set up Vite",
      blocks: [
        {
          kind: "text",
          text: "In a project from `npm create vite@latest my-app -- --template svelte-ts`, add Tailwind CSS:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npm install -D tailwindcss @tailwindcss/vite",
        },
        {
          kind: "text",
          text: 'Replace the template\'s `src/app.css` with one line, `@import "tailwindcss";`. Then add the plugin and a `$lib` alias, which shadcn-svelte needs and the template does not have:',
        },
        {
          kind: "code",
          lang: "tsx",
          title: "vite.config.ts",
          text: `import path from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), svelte()],
  resolve: { alias: { $lib: path.resolve(import.meta.dirname, "src/lib") } },
});`,
        },
        {
          kind: "text",
          text: "Add the same alias to `compilerOptions` in both `tsconfig.json`, where the CLI reads it, and `tsconfig.app.json`, where `svelte-check` does:",
        },
        {
          kind: "code",
          lang: "json",
          title: "tsconfig.json and tsconfig.app.json",
          text: `"paths": {
  "$lib": ["./src/lib"],
  "$lib/*": ["./src/lib/*"]
}`,
        },
        { kind: "text", text: "Then set up shadcn-svelte:" },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npx shadcn-svelte@latest init",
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
        { kind: "install", item: "ombra-gallery", layer: "svelte" },
        {
          kind: "list",
          items: [
            "The files go in an `ombra` folder inside your `components` folder, usually `src/lib/components/ombra`. They are yours to edit.",
            "The CLI adds `@useombra/core`, `@ui-sdk/core`, `@ui-sdk/svelte` and `cn` to your `package.json`.",
            "It asks before it adds Ombra's rules to your global CSS file. Say yes: pull to dismiss and the morphs need them.",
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
          text: "Each photo needs a stable `id`, alt text, a file for the viewer and a smaller one for the grid, and its intrinsic size. These point at files under `static/photos` in SvelteKit, or `public/photos` in Vite; use your own.",
        },
        { kind: "file", file: "svelte/photos.ts", title: "photos.ts" },
        {
          kind: "text",
          text: "Pass them to `OmbraGallery`, in a SvelteKit page or any component:",
        },
        { kind: "file", file: "svelte/gallery.svelte", title: "gallery.svelte" },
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
        { kind: "file", file: "svelte/layouts.svelte", title: "layouts.svelte" },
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
        { kind: "file", file: "svelte/lightbox.svelte", title: "lightbox.svelte" },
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
            "Each part is the default export of its own file, such as `ombra-trigger.svelte`.",
            "Classes go in `class`, not `className`.",
            "Parts take no `render` prop. To change the element a part renders, edit its copied file.",
            "`OmbraSlides` takes a `children` snippet with an index and an item ID, and calls it only for the slides near view.",
            "State comes from `useOmbraRoot()` in `ombra-context.ts`: read `gallery.phase` and `gallery.activeId` in a component inside `OmbraRoot`. A layout of your own reads the photos with `useOmbraGalleryItems()`.",
            "There are no `ombra-zoom` and `ombra-morph` items. `OmbraZoom` comes with `ombra`, and the helpers under both are in `@useombra/core`.",
            "Deep links (`OmbraHistory`) are React only for now. Control `activeId` and `open` on `OmbraRoot` to keep the photo in the URL yourself.",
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
          text: "The Svelte items have the React items' names, under `/r/svelte/`. shadcn-svelte has no registry names, so install them by URL.",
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
            "Each copied file ends with a line naming the Ombra release and the item it came from. To take a newer one, commit your work, run the add command again with `--overwrite`, and put your own edits back from the diff. shadcn-svelte has no `--diff`.",
            "Each time you add `ombra`, shadcn-svelte 1.8 appends its `@property --ombra-pull-live` rule to your global CSS again. The copies are identical and harmless; delete the extra ones.",
          ],
        },
      ],
    },
  ],
};
