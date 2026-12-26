import type { Guide, GuideSection } from "./guides";
import { layerItems, ombraSolidRegistry } from "./install";

/** The Solid layer (MAR-358): installing it in a Vite project, and using it. */

const itemSections: readonly GuideSection[] = layerItems("solid").map((item) => ({
  id: item.name,
  title: item.name,
  blocks: [
    { kind: "text", text: item.description },
    { kind: "install", item: item.name, layer: "solid" },
  ],
}));

/** What `shadcn add` needs to know about a Solid project. The install check writes the same file. */
export const solidComponentsJson = {
  $schema: "https://ui.shadcn.com/schema.json",
  style: "base-nova",
  rsc: false,
  tsx: true,
  tailwind: { config: "", css: "src/index.css", baseColor: "neutral", cssVariables: true },
  aliases: { components: "@/components", utils: "@/lib/utils" },
} as const;

export const solid: Guide = {
  slug: "solid",
  title: "Solid",
  description:
    "The same lightbox in Solid 2 components, for Vite projects. The shadcn CLI copies them into your project, on the same npm core as the React version.",
  sections: [
    {
      id: "requirements",
      title: "Requirements",
      blocks: [
        {
          kind: "list",
          items: [
            "Solid 2, Tailwind CSS 4 and TypeScript 5 or later.",
            "Not Solid 1, nor SolidStart 2, which runs on it. UI SDK, which the dialog is built on, needs Solid 2.",
            "shadcn's own CLI, 4.7 or later. Solid UI's CLI, `solidui-cli`, installs only its own components.",
          ],
        },
      ],
    },
    {
      id: "vite",
      title: "Set up Vite",
      blocks: [
        {
          kind: "text",
          text: "Skip what your project already has. In a project from `npm create vite@latest my-app -- --template solid-ts`, add Tailwind CSS:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: "npm install -D tailwindcss @tailwindcss/vite",
        },
        {
          kind: "text",
          text: "Replace the template's `src/index.css`. The viewer and the recipes use these two theme colours, so set them to your site's:",
        },
        {
          kind: "code",
          lang: "css",
          title: "src/index.css",
          text: `@import "tailwindcss";

@theme {
  --color-background: #fff;
  --color-foreground: #000;
}`,
        },
        { kind: "text", text: "Then add the plugin and an `@` alias:" },
        {
          kind: "code",
          lang: "tsx",
          title: "vite.config.ts",
          text: `import path from "node:path";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), solid()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
});`,
        },
        {
          kind: "text",
          text: "Add the same alias to `compilerOptions` in both `tsconfig.json`, where the CLI reads it, and `tsconfig.app.json`, where `tsc` does:",
        },
        {
          kind: "code",
          lang: "json",
          title: "tsconfig.json and tsconfig.app.json",
          text: `"paths": {
  "@/*": ["./src/*"]
}`,
        },
        {
          kind: "text",
          text: "Last, write `components.json` by hand, at the project's root. Do not run `shadcn init`: it sets up a React project, and installs React packages.",
        },
        {
          kind: "code",
          lang: "json",
          title: "components.json",
          text: JSON.stringify(solidComponentsJson, null, 2),
        },
        {
          kind: "text",
          text: "Keep `jsxImportSource` set to `@solidjs/web` in `tsconfig.app.json`, as the template has it. The copied files take Solid's JSX types from there.",
        },
        {
          kind: "text",
          text: "To render on a server, use the start mode of `@solidjs/vite-plugin`. The components render there and hydrate in the browser, so a page needs nothing around them.",
        },
      ],
    },
    {
      id: "solid-ui",
      title: "With Solid UI",
      blocks: [
        {
          kind: "text",
          text: "[Solid UI](https://www.solid-ui.com)'s CLI has a `components.json` too, and neither CLI accepts the other's file. Save the file above as `components.shadcn.json`, with `~` in place of `@` in its aliases and the `tailwind.css` path from your Solid UI file, and swap it in while you add an Ombra item:",
        },
        {
          kind: "code",
          lang: "bash",
          title: "Terminal",
          text: [
            "mv components.json components.solid-ui.json",
            "cp components.shadcn.json components.json",
            "# run the add command here",
            "mv components.solid-ui.json components.json",
          ].join("\n"),
        },
        {
          kind: "text",
          text: "Solid UI's theme already sets the two colours. The examples below import from `@/components/ombra`, so write `~/components/ombra` instead.",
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
        { kind: "install", item: "ombra-gallery", layer: "solid" },
        {
          kind: "list",
          items: [
            "The files go in an `ombra` folder inside your `components` folder, `src/components/ombra`. They are yours to edit.",
            "The CLI adds `@useombra/core`, `@ui-sdk/core`, `@ui-sdk/solid` and `cn` to your `package.json`.",
            "It adds Ombra's rules to your global CSS file. Keep them: pull to dismiss and the morphs need them.",
            "It also adds `@custom-variant dark (&:is(.dark *));` when that file has no such line, which makes Tailwind's `dark:` classes follow a `dark` class. Ombra does not need it, so delete it if your site follows the system's colour scheme.",
            "UI SDK is in beta, and your package manager may save it with a caret range. Pin both `@ui-sdk` packages to the exact version it installed, so an update cannot bring a breaking beta.",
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
        { kind: "file", file: "solid/photos.ts", title: "photos.ts" },
        { kind: "text", text: "Pass them to `OmbraGallery`, in any component:" },
        { kind: "file", file: "solid/gallery.tsx", title: "gallery.tsx" },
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
        { kind: "file", file: "solid/layouts.tsx", title: "layouts.tsx" },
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
        { kind: "file", file: "solid/lightbox.tsx", title: "lightbox.tsx" },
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
            "Each part has a file of its own, such as `ombra-trigger.tsx`.",
            "Classes go in `class`, not `className`.",
            "Parts take no `render` prop. To change the element a part renders, edit its copied file.",
            "`OmbraSlides` takes a function, called with an `index` accessor and an `itemId`, only for the slides near view.",
            "`mediaRef` on `OmbraTrigger` takes the element, not a ref object, and `OmbraVideo` takes `autoplay`, not `autoPlay`.",
            "State comes from `useContext(RootContext)`, with `RootContext` from `ombra-context.ts`: read `gallery.phase` and `gallery.activeId` in a component inside `OmbraRoot`, without destructuring `gallery`. A layout of your own reads the photos with `useOmbraGalleryItems()`, an accessor.",
            "When a list can be rebuilt with new objects, key your own `<For>` by the photo's ID, as in `keyed={(photo) => photo.id}`, so the triggers keep their elements.",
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
          text: "The Solid items have the React items' names, under `/r/solid/`. To install them by name, as in `npx shadcn@latest add @ombra/ombra-gallery`, add Ombra's registry to `components.json`:",
        },
        {
          kind: "code",
          lang: "json",
          title: "components.json",
          text: `"registries": ${JSON.stringify(ombraSolidRegistry, null, 2)}`,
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
            "Each copied file ends with a line naming the Ombra release and the item it came from. To see what a newer one changes, run the add command again with `--diff` and a file, as in `--diff ombra-gallery.tsx`; without one it prints only the first five. To take it, commit your work, run the command with `--overwrite`, and put your own edits back from the diff.",
            "Each time you add `ombra`, shadcn 4.23 appends its `@property --ombra-pull-live` rule to your global CSS again. The copies are identical and harmless; delete the extra ones.",
          ],
        },
      ],
    },
  ],
};
