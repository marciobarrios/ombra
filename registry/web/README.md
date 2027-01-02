# @useombra/web

[Ombra](https://www.useombra.dev), a lightbox for photos and videos, as custom elements. For plain HTML, Astro, and any framework that has no Ombra layer of its own.

## A page without a bundler

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@useombra/web@0.1/dist/ombra.css" />
<script
  type="module"
  src="https://cdn.jsdelivr.net/npm/@useombra/web@0.1/dist/cdn/ombra.js"
></script>

<ombra-gallery></ombra-gallery>

<script type="module">
  document.querySelector("ombra-gallery").items = [
    {
      id: "road",
      alt: "A road through red rocks",
      caption: "Valley of Fire, Nevada.",
      width: 1600,
      height: 2400,
      frame: "2 / 3",
      thumbSrc: "/road-640.webp",
      src: "/road-1600.webp",
      srcSet: "/road-640.webp 640w, /road-1600.webp 1600w",
    },
  ];
</script>
```

Link `ombra.css` before your own stylesheet, so your classes win over Ombra's. For a site in production, use an exact version in both addresses.

## A project with a bundler

```sh
npm install @useombra/web
```

```ts
import "@useombra/web";
import "@useombra/web/ombra.css";
```

With Tailwind CSS 4, leave out `ombra.css` and add one line to your stylesheet:

```css
@import "tailwindcss";
@import "@useombra/web/tailwind.css";
```

Importing the package registers every element, and gives TypeScript their types by tag name.

## Elements

- `<ombra-gallery>` takes `items` and makes the thumbnails and the viewer. Put `<ombra-bento>` or `<ombra-mosaic>` inside it for another layout.
- `<ombra-album>` takes `photos` and shows one cover that opens them all.
- Both write their buttons' names, and the "carousel" and "slide" screen reader descriptions, in English. Set `labels` before `items` or `photos` to change them.
- For markup of your own, compose the parts, from `<ombra-root>` and `<ombra-trigger>` to `<ombra-slides>`. The doc comment on each element's type lists its attributes, properties and events.

There is no shadow root, so your CSS reaches every part. Each has a `data-slot`, such as `[data-slot="ombra-close"]`. `--color-background` and `--color-foreground` set the viewer's colours: white and black unless your page says otherwise.

The [guide](https://www.useombra.dev/docs/web-components) has more: Astro, styling, labels and composing the parts.

## Versions

Before 1.0, a breaking change raises the minor version and everything else raises the patch. It needs TypeScript 5 or later and runs in browsers that support ES2022.
