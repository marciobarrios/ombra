import { htmlExamplePrompt, htmlSetupPrompt } from "./agent-prompts";
import type { Guide } from "./guides";

/** The custom elements (MAR-359): `@useombra/web` on a plain page and in Astro. */

export const webComponents: Guide = {
  slug: "web-components",
  title: "HTML and Astro",
  description:
    "The same lightbox as custom elements, for plain HTML, Astro and any framework without an Ombra version of its own. It comes from npm or a CDN, and works with or without Tailwind CSS.",
  sections: [
    {
      id: "with-your-agent",
      title: "With your agent",
      blocks: [
        {
          kind: "text",
          text: "Copy this prompt into your coding agent. It installs Ombra from npm or a CDN and picks the stylesheet for a page with or without Tailwind. To do it by hand, follow the rest of this page.",
        },
        { kind: "prompt", prompt: htmlSetupPrompt },
        { kind: "text", text: "Then ask your agent to build a lightbox:" },
        { kind: "prompt", prompt: htmlExamplePrompt },
      ],
    },
    {
      id: "html",
      title: "A plain HTML page",
      blocks: [
        {
          kind: "text",
          text: "Link the stylesheet and the script from a CDN, add the element, and give it your photos. There is nothing to install or build:",
        },
        { kind: "file", file: "web/gallery.html", title: "index.html" },
        {
          kind: "list",
          items: [
            "Each photo needs a stable `id`, alt text, a file for the viewer (`src`, `srcSet`), a smaller one for the grid (`thumbSrc`) and its intrinsic size. `frame` is the thumbnail's shape.",
            "Link `ombra.css` before your own stylesheet, so your classes win over Ombra's.",
            "`@0.1` in both addresses takes fixes by itself. For a site in production, put the same exact version in both.",
          ],
        },
      ],
    },
    {
      id: "astro",
      title: "Astro",
      blocks: [
        {
          kind: "text",
          text: "Astro needs no integration for custom elements. Install the package:",
        },
        { kind: "code", lang: "bash", title: "Terminal", text: "npm install @useombra/web" },
        {
          kind: "text",
          text: "List your photos in a file, or build the list in the component from a content collection:",
        },
        { kind: "file", file: "web/photos.ts", title: "src/photos.ts" },
        {
          kind: "text",
          text: "The component's frontmatter runs when Astro builds the page and its script runs in the browser, so the list travels in a `data-` attribute:",
        },
        { kind: "file", file: "web/gallery.astro", title: "src/components/gallery.astro" },
        {
          kind: "text",
          text: "Use it in a page or layout that has a `<head>`, which is where Astro links the styles. `<ombra-gallery>` makes its thumbnails in the browser. To have them in the HTML that Astro builds, [compose the parts](#parts).",
        },
      ],
    },
    {
      id: "bundler",
      title: "Other projects with a bundler",
      blocks: [
        {
          kind: "text",
          text: 'Install `@useombra/web` the same way and import it once, in code that runs in the browser. The import registers every element and gives TypeScript 5 or later their types by tag name, so `document.querySelector("ombra-gallery")` knows its `items`.',
        },
        {
          kind: "code",
          lang: "tsx",
          title: "main.ts",
          text: 'import "@useombra/web";\nimport "@useombra/web/ombra.css";',
        },
      ],
    },
    {
      id: "tailwind",
      title: "With Tailwind CSS",
      blocks: [
        {
          kind: "text",
          text: "In a project with Tailwind CSS 4, leave `ombra.css` out and add one line to your stylesheet. Tailwind then builds Ombra's classes with yours, from your theme:",
        },
        {
          kind: "code",
          lang: "css",
          title: "global.css",
          text: '@import "tailwindcss";\n@import "@useombra/web/tailwind.css";',
        },
      ],
    },
    {
      id: "styling",
      title: "Without Tailwind CSS",
      blocks: [
        {
          kind: "text",
          text: "`ombra.css` holds every class the elements use, and they apply to Ombra's elements alone. The elements have no shadow root, so your CSS reaches every part by its `data-slot`:",
        },
        {
          kind: "code",
          lang: "css",
          title: "styles.css",
          text: `:root {
  /* The viewer's backdrop, and its text and icons. */
  --color-background: #fffdf8;
  --color-foreground: #221d16;
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-background: #14120f;
    --color-foreground: #f4efe6;
  }
}

ombra-gallery [data-slot="ombra-trigger"] {
  border-radius: 0;
}

[data-slot="ombra-caption"] {
  font-style: italic;
}`,
        },
        {
          kind: "text",
          text: "The colours are white and black unless you set them. [Styling](/docs/styling) lists the other variables, the `data-slot`s and the state attributes, which are the same in every version of Ombra.",
        },
      ],
    },
    {
      id: "layouts",
      title: "Layouts and the album",
      blocks: [
        {
          kind: "text",
          text: "An `<ombra-bento>` or `<ombra-mosaic>` inside the gallery replaces its grid. `<ombra-album>` is the other recipe: one cover that opens every photo. It takes `photos`, and its title in `name`:",
        },
        {
          kind: "code",
          lang: "html",
          title: "index.html",
          text: `<ombra-gallery><ombra-bento max="4"></ombra-bento></ombra-gallery>
<ombra-gallery><ombra-mosaic></ombra-mosaic></ombra-gallery>
<ombra-album name="Summer trip"></ombra-album>

<script type="module">
  import { photos } from "/photos.js";

  for (const gallery of document.querySelectorAll("ombra-gallery")) gallery.items = photos;

  document.querySelector("ombra-album").photos = photos;
</script>`,
        },
      ],
    },
    {
      id: "labels",
      title: "Another language",
      blocks: [
        {
          kind: "text",
          text: "The gallery and the album name their buttons and slides in English, and a screen reader calls the track a carousel and each photo a slide. Set `labels` before `items` or `photos` to change that text. `carousel` and `slide` are those two descriptions. Whatever you leave out stays in English:",
        },
        { kind: "file", file: "web/labels.ts", title: "labels.ts" },
        {
          kind: "code",
          lang: "tsx",
          title: "main.ts",
          text: `const gallery = document.querySelector("ombra-gallery");

if (gallery) {
  gallery.labels = spanish;
  gallery.items = photos;
}`,
        },
        {
          kind: "text",
          text: 'The "+4" tile of a bento or a mosaic takes its name from the `overflowLabel` property of that element: a function that gets the number of hidden photos and returns the text.',
        },
      ],
    },
    {
      id: "parts",
      title: "Compose the parts",
      blocks: [
        {
          kind: "text",
          text: "The recipes are written from the same parts you can use yourself. Triggers and controls go around your own `<button>`, and the viewer waits in a `<template>`. A composed `<ombra-slides>` or `<ombra-slide>` keeps an `aria-roledescription` you set, and otherwise uses the English words:",
        },
        { kind: "file", file: "web/lightbox.html", title: "lightbox.html" },
        {
          kind: "text",
          text: "In Astro, the frontmatter can write both lists. The thumbnails are then in the page's HTML and show before any script runs:",
        },
        { kind: "file", file: "web/lightbox.astro", title: "src/components/lightbox.astro" },
      ],
    },
    {
      id: "differences",
      title: "What differs from React",
      blocks: [
        {
          kind: "text",
          text: "The parts keep their names, their nesting, `data-slot`s, data attributes and CSS variables, and behave the same. [Anatomy](/docs/anatomy), [Behaviour](/docs/behaviour) and the [API reference](/docs/api) are written for React, so read their JSX, props and hooks with these differences in mind:",
        },
        {
          kind: "list",
          items: [
            "`OmbraTrigger` is `<ombra-trigger>`, and its `itemId` prop is the `item-id` attribute. The order of the triggers in the page is the order of the slides, unless you set the root's `itemIds`.",
            "Callbacks are events on the root or the recipe, which do not bubble: `ombra-open-change` (`event.detail.open`) and `ombra-active-id-change` (`event.detail.itemId`).",
            "`ombra-render` fires each time the parts have written to the page. Read `phase` and `activeId` from the root there, to write what depends on the open photo.",
            "Open and close it from your own code with `requestOpen(itemId)` and `requestClose()`. To control it, set `open` or `activeId`: from then on the events only ask, and you accept by setting the property.",
            "The elements come from a package, so there are no copied files to edit. For other markup, compose the parts.",
            "Deep links (`OmbraHistory`) are React only for now. Control `activeId` and `open` to keep the photo in the URL yourself.",
          ],
        },
      ],
    },
    {
      id: "upgrading",
      title: "Upgrading",
      blocks: [
        {
          kind: "text",
          text: "Run `npm update @useombra/web`, or change the version in both CDN addresses. Before 1.0, a breaking change raises the minor version, such as 0.1 to 0.2, and everything else raises the patch. [Its releases](https://github.com/marciobarrios/ombra/releases) are on GitHub.",
        },
      ],
    },
  ],
};
