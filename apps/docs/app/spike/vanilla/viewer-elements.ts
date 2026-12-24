import { spacerWidth } from "@useombra/core/slide-track";

import type { SpikePhoto } from "../photos";
import { setAttributes } from "../../../../../registry/web/src/attributes";
import { create, icon } from "./dom";
import type { GalleryRecipe } from "./recipe";

// The markup of the `ombra-gallery` recipe. Its classes are the React parts' own: the ones Ombra's
// CSS and the core depend on are the `data-slot` names and the track's and slides' geometry.

const VIEWER =
  "[--ombra-surface:var(--color-background,white)] [--ombra-ink:var(--color-foreground,black)] [--ombra-pull:var(--ombra-pull-live,0)] print:hidden fixed inset-0 z-50 touch-pan-x touch-pan-y data-[phase=closing]:pointer-events-none";

const BACKDROP = `${VIEWER} bg-(--ombra-surface)`;

const CONTENT = `${VIEWER} [--ombra-zoom:1] m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden border-0 bg-transparent p-0 text-(--ombra-ink) outline-none`;

const ACTION =
  "inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30";

const NAVIGATION = "pointer-events-none absolute inset-y-0 flex items-center";

const TRACK =
  "@container isolate flex h-full min-w-0 snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain touch-pan-x select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current";

// Lets the first and last slides rest in the centre.
const TRACK_END = "shrink-0 basis-[max(0px,calc(7cqi-1rem))]";

const SLIDE =
  "flex h-full min-h-0 w-[86cqi] shrink-0 snap-center snap-always items-center justify-center [container-type:size] data-[active=true]:z-1 transition-opacity duration-200 ease-out motion-reduce:transition-none in-data-[neighbours=hidden]:data-[active=false]:opacity-0";

const ZOOM = "flex h-full min-h-0 w-full min-w-0 touch-manipulation items-center justify-center";

const MEDIA =
  "group/media relative m-auto aspect-(--ombra-media-ratio) w-[min(100cqw,calc(100cqh*var(--ombra-media-ratio)))] max-h-full max-w-full shrink-0 [&>img]:h-full [&>img]:w-full [&>img]:object-contain rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5";

const FALLBACK =
  "absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex";

const CAPTION =
  "mb-3 box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80 [@media(max-height:30rem)]:mb-0";

const STRIP =
  "touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[overflowing=true]:snap-x data-[overflowing=true]:snap-mandatory [@media(max-height:30rem)]:hidden";

const STRIP_ROW =
  "mx-auto flex w-max gap-2 px-1 in-data-[overflowing=true]:px-[max(0.25rem,calc(50%-1.375rem))]";

const THUMBNAIL =
  "relative size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100";

function action(slot: string, label: string, path: string, className = ""): HTMLButtonElement {
  return create(
    "button",
    {
      type: "button",
      "data-slot": slot,
      "aria-label": label,
      class: `${ACTION} ${className}`,
    },
    // Right to left, previous points right and next points left.
    icon(path, className === "" ? "size-5" : "size-5 rtl:-scale-x-100"),
  );
}

const chrome = (className: string, ...children: Node[]) =>
  create("div", { "data-slot": "ombra-chrome", class: className }, ...children);

export function createViewerElements({ labels, thumbnails }: GalleryRecipe) {
  const counter = create("span", {
    "data-slot": "ombra-counter",
    class: "font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums",
  });

  const zoomOut = action("ombra-zoom-out", labels.zoomOut, "M4 10 H16");
  const zoomReset = action("ombra-zoom-reset", labels.zoomReset, "M5 5 H15 V15 H5 Z");
  const zoomIn = action("ombra-zoom-in", labels.zoomIn, "M10 4 V16 M4 10 H16");
  const close = action("ombra-close", labels.close, "M5 5 L15 15 M15 5 L5 15");
  const floating = "pointer-events-auto bg-(--ombra-surface)/40";
  const previous = action("ombra-previous", labels.previous, "M12 4 L6 10 L12 16", floating);
  const next = action("ombra-next", labels.next, "M8 4 L14 10 L8 16", floating);
  const title = create("h2", { class: "sr-only" });
  const caption = create("div", { "data-slot": "ombra-caption", class: CAPTION });

  // Its text changes once per slide the track rests on.
  const live = create("p", {
    role: "status",
    "data-slot": "ombra-live",
    class: "pointer-events-none sr-only",
  });

  const trackEnd = create("div", { "aria-hidden": "true", class: TRACK_END });

  const track = create(
    "div",
    {
      "data-slot": "ombra-track",
      role: "region",
      "aria-roledescription": "carousel",
      "aria-label": "Photographs",
      // It scrolls, so it has to be in the tab order.
      tabindex: 0,
      class: TRACK,
    },
    live,
    create("div", { "aria-hidden": "true", class: TRACK_END }),
    trackEnd,
  );

  const row = create("div", { "data-slot": "ombra-thumbnails-row", class: STRIP_ROW });

  const strip = create(
    "nav",
    { "data-slot": "ombra-thumbnails", "aria-label": "Thumbnails", class: STRIP },
    row,
  );

  const footer = create(
    "footer",
    {
      class:
        "pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]",
    },
    caption,
  );

  if (thumbnails) footer.append(strip);

  const header = create(
    "header",
    {
      class:
        "flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]",
    },
    counter,
    create("div", { class: "flex items-center gap-1" }, zoomOut, zoomReset, zoomIn, close),
  );

  const sheet = create(
    "div",
    { "data-slot": "ombra-sheet", class: "flex min-h-0 min-w-0 flex-1 flex-col" },
    chrome("", header),
    create(
      "div",
      { class: "relative min-h-0 min-w-0 flex-1" },
      track,
      chrome(`${NAVIGATION} start-2`, previous),
      chrome(`${NAVIGATION} end-2`, next),
    ),
    chrome("", footer),
  );

  return {
    backdrop: create("div", { "data-slot": "ombra-backdrop", class: BACKDROP }),
    content: create("div", { "data-slot": "ombra-viewer", class: CONTENT }, title, sheet),
    title,
    caption,
    close,
    counter,
    zoomOut,
    zoomReset,
    zoomIn,
    previous,
    next,
    track,
    trackEnd,
    live,
    strip,
    row,
  };
}

export type ViewerElements = ReturnType<typeof createViewerElements>;

/** Stands in for a run of far slides. */
export function createSpacer(): HTMLElement {
  return create("div", {
    "aria-hidden": "true",
    "data-slot": "ombra-slide-spacer",
    class: "w-(--ombra-spacer-width) shrink-0",
  });
}

export function sizeSpacer(spacer: HTMLElement, slides: number) {
  setAttributes(spacer, { "data-slides": slides });
  // Through CSSOM, which a strict style CSP allows (MAR-85).
  spacer.style.setProperty("--ombra-spacer-width", spacerWidth(slides));
}

export function createSlide(label: string): HTMLElement {
  return create("div", {
    "data-slot": "ombra-slide",
    role: "group",
    "aria-roledescription": "slide",
    "aria-label": label,
    class: SLIDE,
  });
}

/** A photo at its ratio, and the zoom surface around it when its slide zooms. */
export function createPhoto(item: SpikePhoto, sizes: string, zooms: boolean) {
  const image = create("img", {
    "data-slot": "ombra-image",
    sizes,
    width: item.width,
    height: item.height,
    draggable: "false",
    class: "rounded-[inherit] group-data-[status=error]/media:opacity-0",
  });

  const media = create(
    "div",
    { "data-slot": "ombra-media", class: MEDIA },
    image,
    create(
      "span",
      { "data-slot": "ombra-media-fallback", class: FALLBACK },
      "This photo could not load.",
    ),
  );

  media.style.setProperty("--ombra-media-ratio", `${item.width / item.height}`);

  const zoom = zooms ? create("div", { "data-slot": "ombra-zoom", class: ZOOM }, media) : null;

  return { image, media, zoom };
}

export function createThumbnail(item: SpikePhoto): HTMLButtonElement {
  return create("button", {
    type: "button",
    "data-slot": "ombra-thumbnail",
    "data-active": "false",
    "aria-label": item.alt,
    class: THUMBNAIL,
  });
}

export function createThumbnailImage(item: SpikePhoto): HTMLImageElement {
  return create("img", {
    src: item.thumbSrc,
    alt: "",
    class:
      "h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10",
  });
}

/** The page's button for one photo, before the dialog makes it a trigger. */
export function createTile(item: SpikePhoto, sizes: string, className: string): HTMLButtonElement {
  const image = create("img", {
    sizes,
    alt: item.alt,
    width: item.width,
    height: item.height,
    class: "h-full w-full rounded-[inherit] object-cover",
  });

  setAttributes(image, { srcset: item.srcSet, src: item.thumbSrc });

  return create(
    "button",
    {
      type: "button",
      "data-slot": "ombra-trigger",
      class: `block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${className}`,
    },
    image,
  );
}
