// The public API as the docs describe it. Plain data with no imports, so
// `tools/api-types/generate.ts` can read it with Node and write the type checks that
// `pnpm typecheck` runs against the registry source.

export type SurfaceNote = {
  name: string;
  /** The TypeScript type as a reader should see it. `pnpm typecheck` compares it with the source. */
  type: string;
  /** The value used when the prop is left out, as TypeScript source. Checked against `type`. */
  default?: string;
  /** The type has no `?` on this key. Checked too. */
  required?: true;
  note: string;
};

/** A table of an object type's keys, such as a part's props or a hook's return value. */
export type ObjectTable = {
  kind: "object";
  title: "Props" | "Returns" | "Item fields" | "Photo fields";
  /** The TypeScript type the table describes. */
  of: string;
  /**
   * Props the part passes through, as a TypeScript type. The table lists every key the part
   * adds; without a base it lists every key of `of`.
   */
  base?: string;
  entries: readonly SurfaceNote[];
};

/** A function's parameters, in order. */
export type ParameterTable = {
  kind: "parameters";
  title: "Parameters";
  /** The function's exported name. */
  of: string;
  entries: readonly SurfaceNote[];
};

export type ApiTable = ObjectTable | ParameterTable;

/** A `data-*` attribute or CSS variable a part sets. The registry source must contain its name. */
export type ApiHook = { name: string; note: string };

export type ApiPart = {
  name: string;
  /** The registry item that installs it. */
  item:
    | "ombra"
    | "ombra-gallery"
    | "ombra-album"
    | "ombra-bento"
    | "ombra-mosaic"
    | "ombra-morph"
    | "ombra-zoom";
  /** Its file under `components/ombra`. */
  file: string;
  /** What it does. Backticks render as code. */
  summary: string;
  /** The element it renders, or what it renders instead. */
  renders: string;
  /** Its `data-slot`. The registry source must contain it. */
  slot?: string;
  tables: readonly ApiTable[];
  /** A function's return type when it is not an object worth a table. Checked. */
  returns?: string;
  dataAttributes?: readonly ApiHook[];
  cssVariables?: readonly ApiHook[];
};

export type ApiGroup = { id: string; title: string; intro: string; parts: readonly ApiPart[] };

const morphEngine = '"flip" | "vt" | "fade"';

const buttonBase = 'useRender.ComponentProps<"button">';

const divBase = 'useRender.ComponentProps<"div">';

const renderNote =
  "Takes every prop of its element, plus Base UI's `render` to swap the element and a `className` that may be a function of the part's state.";

/** `OmbraRoot` and the recipes that wrap it share these. */
const rootProps = [
  {
    name: "morph",
    type: morphEngine,
    default: '"flip"',
    note: "How the photo travels between the thumbnail and the viewer. A browser without View Transitions runs FLIP for vt, and reduced motion always fades.",
  },
  {
    name: "morphFallback",
    type: '"auto" | "off"',
    default: '"auto"',
    note: "With auto, a device that cannot keep up gets a cheaper morph for the rest of the page's session: a view transition the browser skips, or one of the first two morphs dropping frames, steps vt down to flip and flip down to fade. off always runs morph, for a forced mode, though reduced motion still fades and a browser without View Transitions still runs flip for vt. An automated browser (navigator.webdriver), such as an end-to-end test, is never judged.",
  },
  {
    name: "open",
    type: "boolean",
    note: "Controlled open state. A closing viewer already counts as closed.",
  },
  {
    name: "defaultOpen",
    type: "boolean",
    default: "false",
    note: "Initial open state when open is left uncontrolled.",
  },
  {
    name: "onOpenChange",
    type: "(open: boolean) => void",
    note: "The viewer asks to open or close. A controlled parent may ignore the request, or answer within about a second.",
  },
  { name: "activeId", type: "string | null", note: "Controlled active item id." },
  {
    name: "defaultActiveId",
    type: "string | null",
    default: "null",
    note: "Initial active item when activeId is left uncontrolled.",
  },
  {
    name: "onActiveIdChange",
    type: "(itemId: string) => void",
    note: "The viewer asks to show another item. A controlled parent may ignore the request.",
  },
  {
    name: "revealItem",
    type: "(itemId: string) => void | Promise<void> | false",
    note: "Brings back an item whose trigger is not mounted, such as a row a virtualized list left out: scroll the list to it. Called while the viewer is open when the active item has no trigger, and on close. The close waits a few frames for the trigger to mount and hold still, or for a returned Promise first, then morphs onto it. Return false when the item cannot be shown: the close fades at once. A trigger that has not arrived within a second fades too.",
  },
] as const satisfies readonly SurfaceNote[];

/** Props of `OmbraRoot`, the `ombra` item page's first table. */
export const ombraRootProps = [
  { name: "children", type: "ReactNode", note: "The triggers and the portal." },
  {
    name: "itemIds",
    type: "readonly string[] | ((payload: string | null) => readonly string[])",
    note: "The collection, in navigation order. The slides mount only with the viewer, so a closed viewer learns what it can open on from here. A function builds it from the payload of the trigger pressed, so one root holds a gallery per message or post. Item IDs stay unique across every gallery. It can change while the viewer is open: items added at either end, mid-swipe or at rest, never move the photo on screen, so an endless feed can load its next page from the viewer.",
  },
  ...rootProps,
  {
    name: "payload",
    type: "string | null",
    note: "Controlled payload: the gallery the viewer shows. Null when none is chosen.",
  },
  {
    name: "defaultPayload",
    type: "string | null",
    note: "Initial payload when payload is left uncontrolled, so a deep-linked or server-rendered viewer opens on its gallery with no trigger pressed.",
  },
  {
    name: "onPayloadChange",
    type: "(payload: string) => void",
    note: "A trigger with another payload asks to open. The open waits for the payload, so a controlled parent that keeps its own refuses it.",
  },
] as const satisfies readonly SurfaceNote[];

/** Props of `OmbraAlbum`, the item page's first table. */
export const albumProps = [
  {
    name: "title",
    type: "string",
    required: true,
    note: "The album's name: the cover's label and the viewer's visible title.",
  },
  {
    name: "photos",
    type: "readonly OmbraAlbumPhoto[]",
    required: true,
    note: "The first photo is the cover. Each one takes the fields listed under Photo fields.",
  },
  { name: "className", type: "string", note: "Class on the cover." },
  ...rootProps,
] as const satisfies readonly SurfaceNote[];

/** Fields of each `OmbraAlbumPhoto`. */
export const albumPhotoFields = [
  { name: "id", type: "string", required: true, note: "Stable identity." },
  {
    name: "alt",
    type: "string",
    required: true,
    note: "Accessible name of the photo, used as its slide's name.",
  },
  { name: "caption", type: "string", note: "Text under the photo in the viewer." },
  { name: "width", type: "number", required: true, note: "Intrinsic width in pixels." },
  {
    name: "height",
    type: "number",
    required: true,
    note: "Intrinsic height in pixels.",
  },
  { name: "src", type: "string", required: true, note: "The fallback source." },
  {
    name: "sources",
    type: "readonly { srcSet: string; type: string }[]",
    note: "Sources the browser may prefer, such as a modern format, offered through `<source>`.",
  },
] as const satisfies readonly SurfaceNote[];

/** Props of `OmbraGallery`, the item page's first table. */
export const galleryProps = [
  {
    name: "items",
    type: "readonly OmbraGalleryItem[]",
    required: true,
    note: "Photos, in navigation order. Each one needs every field listed under Item fields.",
  },
  {
    name: "thumbnails",
    type: "boolean",
    default: "true",
    note: "Shows the thumbnail strip under the photo. A gallery of one photo never shows it.",
  },
  { name: "className", type: "string", note: "Class on the gallery root." },
  {
    name: "children",
    type: "ReactNode",
    note: "The triggers' layout: `OmbraGalleryGrid` when left out, or `OmbraBento`, `OmbraMosaic` or your own tiles.",
  },
  ...rootProps,
] as const satisfies readonly SurfaceNote[];

/** Props of `OmbraBento`, its item page's first table. */
export const bentoProps = [
  {
    name: "max",
    type: "number",
    default: "5",
    note: 'The most tiles to show, the overflow tile included, from 1 to 5. Past it, the last tile reads "+N" and opens the first photo without a tile.',
  },
  {
    name: "overflowLabel",
    type: "(hidden: number) => string",
    note: "The overflow tile's accessible name, given the number of photos behind it. Defaults to `N more photos`.",
  },
  {
    name: "className",
    type: "string",
    note: "Class on the bento grid, merged after the defaults. Override the aspect ratio, gap or template here.",
  },
] as const satisfies readonly SurfaceNote[];

/** Props of `OmbraMosaic`, its item page's first table. */
export const mosaicProps = [
  {
    name: "max",
    type: "number",
    note: 'The most tiles to show, the overflow tile included, at least 1. Past it, the last tile reads "+N" and opens the first photo without a tile. Left out, every photo gets a tile.',
  },
  {
    name: "overflowLabel",
    type: "(hidden: number) => string",
    note: "The overflow tile's accessible name, given the number of photos behind it. Defaults to `N more photos`.",
  },
  {
    name: "className",
    type: "string",
    note: "Class on the mosaic, merged after the defaults. Set `--ombra-row-height` here or on an ancestor to change the row height at every width.",
  },
] as const satisfies readonly SurfaceNote[];

/** Fields of `OmbraGalleryItem`. */
export const galleryItemFields = [
  {
    name: "id",
    type: "string",
    required: true,
    note: "Stable identity. A reorder keeps the open photo open.",
  },
  {
    name: "alt",
    type: "string",
    required: true,
    note: "Accessible name of the photo. The viewer uses it as the dialog name.",
  },
  { name: "caption", type: "string", required: true, note: "Text under the photo in the viewer." },
  {
    name: "width",
    type: "number",
    note: "Intrinsic width in pixels. With `height`, it reserves the photo's box before the file loads.",
  },
  {
    name: "height",
    type: "number",
    note: "Intrinsic height in pixels. Without both, the viewer measures the photo once it loads and fades it in.",
  },
  {
    name: "frame",
    type: "string",
    required: true,
    note: 'Aspect ratio of the thumbnail as width over height, such as "3 / 2" or "1.5". The layouts place tiles by it, so a value they cannot read, such as a `var()`, lays out square.',
  },
  { name: "src", type: "string", required: true, note: "Full-size image URL." },
  {
    name: "thumbSrc",
    type: "string",
    required: true,
    note: "Thumbnail URL. The trigger image uses object-cover inside frame.",
  },
  {
    name: "srcSet",
    type: "string",
    required: true,
    note: "Full-size srcset. The viewer swaps to it once the image has decoded.",
  },
  {
    name: "video",
    type: "readonly OmbraVideoSource[]",
    note: "Makes the item a video: each `{ src, type }` becomes a `<source>`, and the browser plays the first it supports. The image fields are then the poster, which the tile shows with a play badge and the morph flies. The slide has no zoom, and the video plays once the viewer has opened.",
  },
  {
    name: "duration",
    type: "number",
    note: "A video's length in seconds. The tile shows it in a corner, as `0:07`, and adds the same text to its name. Left out, the tile shows none: the grid never loads a video to measure it.",
  },
] as const satisfies readonly SurfaceNote[];

/** Parameters of `resolveMorphEngine`, in order. `examples/ombra-morph.tsx` is a call that typechecks. */
export const morphParams = [
  {
    name: "requested",
    type: morphEngine,
    required: true,
    note: "The engine the caller asked for.",
  },
  {
    name: "reduced",
    type: "boolean",
    required: true,
    note: "True when the user prefers reduced motion. The result is then fade.",
  },
] as const satisfies readonly SurfaceNote[];

/**
 * Parameters of `useZoom`, in order. Leave spring and slow false: they are spike experiments,
 * and the product easing is the cubic curve.
 */
export const zoomParams = [
  {
    name: "trackRef",
    type: "RefObject<HTMLElement | null>",
    required: true,
    note: "The slide track element.",
  },
  {
    name: "layerRef",
    type: "RefObject<HTMLElement | null>",
    required: true,
    note: "The element that scales.",
  },
  {
    name: "enabled",
    type: "boolean",
    required: true,
    note: "False leaves the photo at its fitted size.",
  },
  {
    name: "onSettled",
    type: "() => void",
    required: true,
    note: "Called when a zoom gesture finishes.",
  },
  { name: "spring", type: "boolean", required: true, note: "Spike experiment. Pass false." },
  { name: "slow", type: "boolean", required: true, note: "Spike experiment. Pass false." },
  {
    name: "reduced",
    type: "boolean",
    required: true,
    note: "True when the user prefers reduced motion.",
  },
  {
    name: "gestureRef",
    type: "RefObject<boolean>",
    required: true,
    note: "Set true while a zoom gesture owns the pointer.",
  },
  {
    name: "pullingRef",
    type: "RefObject<boolean>",
    note: "True while a pull to dismiss owns the pointer. A pinch then waits. Without it, nothing pulls.",
  },
  {
    name: "restedRef",
    type: "RefObject<boolean>",
    note: "False while the track is between two slides. A pinch waits until it rests. Without it, the track always counts as rested.",
  },
  {
    name: "limitRef",
    type: "RefObject<ZoomLimit | null>",
    note: "The media and natural width that set the zoom ceiling. Without it, zoom stops at 4×.",
  },
  {
    name: "pinchOut",
    type: "PinchOut",
    note: "Hears a pinch below the fitted size: `move(progress)` while it shrinks the photo, `close()` when the fingers lift below 0.85× and `back(duration)` when the photo springs back instead. Without it, the photo always springs back.",
  },
] as const satisfies readonly SurfaceNote[];

const zoomReturns = [
  {
    name: "zoomed",
    type: "boolean",
    required: true,
    note: "Whether the photo rests above its fitted size.",
  },
  { name: "zoomIn", type: "() => void", required: true, note: "Zooms in one step." },
  { name: "zoomOut", type: "() => void", required: true, note: "Zooms out one step." },
  {
    name: "reset",
    type: "() => void",
    required: true,
    note: "Returns to the fitted size at once, with no animation.",
  },
  {
    name: "home",
    type: "() => void",
    required: true,
    note: "Returns to the fitted size with the zoom animation, as the `0` key does.",
  },
  {
    name: "panBy",
    type: "(dx: number, dy: number) => void",
    required: true,
    note: "Moves the view over the zoomed photo by these screen pixels, as a scroll would: a positive `dx` shows more of the right side. Stops at the photo's edges and does nothing at its fitted size. The viewer's arrow keys call it.",
  },
] as const satisfies readonly SurfaceNote[];

const disabledAttribute: ApiHook = {
  name: "data-disabled",
  note: "Present while the button is disabled.",
};

/** Every public part, in the order the API reference shows them. */
export const apiGroups: readonly ApiGroup[] = [
  {
    id: "state",
    title: "State",
    intro: "The root owns the open state and the active item. Everything else reads it.",
    parts: [
      {
        name: "OmbraRoot",
        item: "ombra",
        file: "ombra-root.tsx",
        summary:
          "Coordinates the open state, the active item and the morph lifecycle, controlled or not. It renders Base UI's dialog root, so the parts inside need no dialog root of their own. Items are identified by stable string IDs, never by index.",
        renders: "No element.",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraRootProps",
            entries: ombraRootProps,
          },
        ],
      },
      {
        name: "useOmbraState",
        item: "ombra",
        file: "ombra-root.tsx",
        summary:
          "The viewer's state, for captions, titles and announcements you render around the parts. Throws outside an `OmbraRoot`.",
        renders: "A hook. It takes no arguments.",
        tables: [
          {
            kind: "object",
            title: "Returns",
            of: "ReturnType<typeof useOmbraState>",
            entries: [
              {
                name: "open",
                type: "boolean",
                required: true,
                note: "True while the viewer is mounted: opening, open or closing.",
              },
              {
                name: "phase",
                type: '"closed" | "opening" | "open" | "closing"',
                required: true,
                note: "Where the viewer is in its open and close lifecycle.",
              },
              {
                name: "activeId",
                type: "string | null",
                required: true,
                note: "The resolved active item, controlled or not.",
              },
              {
                name: "index",
                type: "number",
                required: true,
                note: "The active item's position in itemIds, or -1.",
              },
              {
                name: "itemIds",
                type: "readonly string[]",
                required: true,
                note: "The collection the root was given, or built from the payload.",
              },
            ],
          },
        ],
      },
      {
        name: "useOmbraPayload",
        item: "ombra",
        file: "ombra-root.tsx",
        summary:
          "The payload of the trigger that opened the viewer, or the root's `defaultPayload`, such as the ID of the message whose photos it shows. Render that gallery's slides from it. It stays after a close, so the closing morph and Forward keep their gallery. Throws outside an `OmbraRoot`.",
        renders: "A hook. It takes no arguments.",
        tables: [],
        returns: "string | null",
      },
      {
        name: "OmbraHistory",
        item: "ombra",
        file: "ombra-history.tsx",
        summary:
          "Gives the open viewer a browser history entry, so Back closes it with its morph and returns focus to the trigger, and Forward opens it again. With `param`, the URL names the active item: moving to another item replaces the entry rather than adding one, and a page loaded with that URL opens on the item in place: closing it removes the item from the URL, and Back leaves the page, because browsers skip a history entry a page adds before anyone has interacted with it. Render it inside `OmbraRoot` or `OmbraGallery`. It works with the Next.js App Router and with no router.",
        renders: "No element.",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraHistoryProps",
            entries: [
              {
                name: "param",
                type: "string",
                note: "The search parameter that names the active item, such as `photo` for `?photo=harbour`. Without it, Back still closes the viewer, but the URL stays the same. Give each gallery on a page its own.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "trigger",
    title: "Trigger",
    intro:
      "The thumbnail on the page. The open morph flies from it and the close morph lands on it.",
    parts: [
      {
        name: "OmbraTrigger",
        item: "ombra",
        file: "ombra-trigger.tsx",
        summary:
          "Opens its item. Base UI supplies the button semantics, `aria-haspopup`, `aria-expanded` and `aria-controls`; the root decides whether the press opens, so a controlled parent can refuse it. A handler that calls `event.preventBaseUIHandler()` cancels the open. The thumbnail needs a laid-out size, and must not be clipped or skewed. A rotated thumbnail is fine. A trigger reads none of the viewer's state, so opening, swiping and closing render again only the triggers whose `aria-expanded` changes.",
        renders: "A `<button>`, through Base UI's `Dialog.Trigger`.",
        slot: "ombra-trigger",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraTriggerProps",
            base: 'Omit<ComponentPropsWithRef<typeof Dialog.Trigger>, "handle" | "payload">',
            entries: [
              {
                name: "itemId",
                type: "string",
                required: true,
                note: "The item this trigger opens. It matches the item's stable ID, not its position.",
              },
              {
                name: "mediaRef",
                type: "RefObject<HTMLElement | null>",
                note: "The thumbnail the morphs fly from and land on. Defaults to the first `<img>` inside the trigger; pass a ref for a picture or a background-image element.",
              },
              {
                name: "payload",
                type: "string",
                note: "The key the press carries to the root, such as the ID of the message the photo belongs to. The root builds its collection from it, and the viewer reads it with `useOmbraPayload()`. A trigger without one opens on the gallery already chosen.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "dialog-shell",
    title: "Dialog shell",
    intro:
      "Base UI's dialog parts, styled as a full-viewport viewer. Inside an `OmbraRoot` the portal runs the morphs, pull to dismiss, zoom and the keyboard shortcuts.",
    parts: [
      {
        name: "OmbraPortal",
        item: "ombra",
        file: "ombra-dialog.tsx",
        summary:
          "Base UI's portal, including its `container` and `keepMounted` options. Inside an `OmbraRoot` it also runs the viewer, so render one portal per root. It renders the morph's styles beside the dialog, so a closing view transition still has them.",
        renders: "A `<div>` at the end of `document.body`, through Base UI's `Dialog.Portal`.",
        slot: "ombra-portal",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraPortalProps",
            base: "ComponentPropsWithRef<typeof Dialog.Portal>",
            entries: [
              {
                name: "warmUp",
                type: "boolean",
                default: "false",
                note: "Renders the parts once before the first open, into a document with no window and without committing them, so the first open runs code the browser has already compiled. `OmbraGallery` and `OmbraAlbum` turn it on. Leave it off when a part reaches the page while it renders: `ReactDOM.preload` (Next.js `Image` with `preload`), or a portal into `document.body`.",
              },
            ],
          },
        ],
      },
      {
        name: "OmbraBackdrop",
        item: "ombra",
        file: "ombra-dialog.tsx",
        summary:
          "The full-viewport surface behind the photo. It fades while the viewer is pulled. Base UI's `data-open`, `data-closed`, `data-starting-style` and `data-ending-style` apply too.",
        renders: "A `<div>`, through Base UI's `Dialog.Backdrop`.",
        slot: "ombra-backdrop",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraBackdropProps",
            base: "ComponentPropsWithRef<typeof Dialog.Backdrop>",
            entries: [
              {
                name: "forceRender",
                type: "boolean",
                default: "true",
                note: "Render the backdrop when the viewer opens inside another dialog. Base UI leaves a nested dialog's backdrop out by default; the viewer needs its surface.",
              },
            ],
          },
        ],
        cssVariables: [
          {
            name: "--ombra-pull",
            note: "Signed pull progress, -1 to 1. Negative while the photo is pushed up.",
          },
          {
            name: "--ombra-surface",
            note: "The viewer's background. Defaults to the page's `--color-background`, so Safari's bars match it.",
          },
          {
            name: "--ombra-ink",
            note: "The viewer's text and icon colour. Defaults to the page's `--color-foreground`.",
          },
        ],
      },
      {
        name: "OmbraContent",
        item: "ombra",
        file: "ombra-dialog.tsx",
        summary:
          "The dialog: a full-viewport shell whose header, media, controls and labels are yours. Name it with `aria-label` or an `OmbraTitle` inside. Focus starts on the first enabled `OmbraClose` without scrolling the page. Your `onKeyDown` runs before the viewer's shortcuts, so preventing a key replaces its shortcut. The state attributes below, and updates to `--ombra-zoom` and `--ombra-pull`, need an `OmbraRoot`; Base UI's `data-open` and `data-closed` apply too.",
        renders: 'A `<div role="dialog">`, through Base UI\'s `Dialog.Popup`.',
        slot: "ombra-content",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraContentProps",
            base: "ComponentPropsWithRef<typeof Dialog.Popup>",
            entries: [],
          },
        ],
        dataAttributes: [
          {
            name: "data-phase",
            note: "`closed`, `opening`, `open` or `closing`.",
          },
          {
            name: "data-engine",
            note: "The requested morph, `flip`, `vt` or `fade`, or the cheaper one `morphFallback` stepped down to, or `fade` under reduced motion. A browser without View Transitions still reports `vt` while it runs FLIP.",
          },
          {
            name: "data-chrome",
            note: "`shown` or `hidden`. A tap on the photo toggles it, and the registry CSS fades every `OmbraChrome` while it is hidden.",
          },
          {
            name: "data-zoomed",
            note: "`true` while the active photo rests above its fitted size.",
          },
          { name: "data-pulling", note: "`true` while a pull to dismiss owns the gesture." },
        ],
        cssVariables: [
          {
            name: "--ombra-pull",
            note: "Signed pull progress, -1 to 1. Negative while the photo is pushed up. It reads a live value, so a drag re-renders nothing.",
          },
          {
            name: "--ombra-zoom",
            note: "The active photo's scale, 1 at its fitted size. The zoom gesture writes it.",
          },
          { name: "--ombra-surface", note: "The viewer's background, as on the backdrop." },
          { name: "--ombra-ink", note: "The viewer's text and icon colour, as on the backdrop." },
        ],
      },
      {
        name: "OmbraChrome",
        item: "ombra",
        file: "ombra-dialog.tsx",
        summary:
          "A region of controls a tap on the photo hides and a second tap shows. While hidden it stays in the tab order, and focus inside it shows it again. The registry CSS fades it without changing its box, so the photo does not move.",
        renders: "A `<div>`.",
        slot: "ombra-chrome",
        tables: [
          { kind: "object", title: "Props", of: "OmbraChromeProps", base: divBase, entries: [] },
        ],
      },
      {
        name: "OmbraClose",
        item: "ombra",
        file: "ombra-dialog.tsx",
        summary:
          "Closes the viewer. Supply visible text or `aria-label` in your language. The viewer focuses the first enabled one when it opens.",
        renders: "A `<button>`, through Base UI's `Dialog.Close`.",
        slot: "ombra-close",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraCloseProps",
            base: "ComponentPropsWithRef<typeof Dialog.Close>",
            entries: [],
          },
        ],
      },
      {
        name: "OmbraTitle",
        item: "ombra",
        file: "ombra-dialog.tsx",
        summary:
          "The dialog's name: the popup's `aria-labelledby` points at it. Add `sr-only` to name the dialog without showing the text.",
        renders: "An `<h2>`, through Base UI's `Dialog.Title`.",
        slot: "ombra-title",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraTitleProps",
            base: "ComponentPropsWithRef<typeof Dialog.Title>",
            entries: [],
          },
        ],
      },
    ],
  },
  {
    id: "slides",
    title: "Slides",
    intro:
      "A native scroll-snap track of one slide per item. The media inside each slide is the box the morph lands on.",
    parts: [
      {
        name: "OmbraSlides",
        item: "ombra",
        file: "ombra-slides.tsx",
        summary:
          'The scroll-snap track. The active item follows the slide nearest the centre as it scrolls. It is named "Photos" unless you pass `aria-label` or `aria-labelledby`, and it holds a polite live region that announces each slide it rests on. When `itemIds` changes, the slide on screen stays where it is, even mid-swipe: items added or removed before it shift the track by whole slides in the same frame.',
        renders: 'A `<div role="region" aria-roledescription="carousel">`.',
        slot: "ombra-track",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraSlidesProps",
            base: 'Omit<useRender.ComponentProps<"div">, "children">',
            entries: [
              {
                name: "children",
                type: "ReactNode | ((index: number, itemId: string) => ReactNode)",
                note: "The slides: one `OmbraSlide` per item, or a function that returns the `OmbraSlide` for the item at `index` in the root's order. The track calls the function only for the slides near view and holds the rest with spacers, so a collection of thousands is never mapped to slide elements. It keys each slide for you. A slide already rendered is reused while its index and the function stay the same, so a function kept stable with `useCallback` re-renders only the slides that enter the window.",
              },
              {
                name: "announce",
                type: "(itemId: string, position: number, count: number) => string",
                note: "The announcement for the slide the track rests on. `position` is one-based. Without it, the text is `Image N of M`.",
              },
              {
                name: "mountReach",
                type: "number",
                default: "3",
                note: "How many slides on each side of the active one, and of the one the track is centred on, keep their content mounted. One more slide on each side keeps an empty box, so a swipe always has a slide to land on. Slides further away are not rendered: each run of them is one `ombra-slide-spacer` of the same length, so scrolling and snapping are unchanged and a gallery of thousands of photos holds a few slide elements. The viewer's first frame mounts only the active slide's content, and the rest of the reach mounts in the render right after. A slide mounts a few positions before it scrolls into view, so its media should show something cheap at once, such as a thumbnail; without one, pass `Infinity` to mount every slide.",
              },
            ],
          },
        ],
        dataAttributes: [
          {
            name: "data-neighbours",
            note: "`hidden` while the active photo is zoomed, which fades out the slides around it. A pan past the photo's edge removes it as the track starts to move.",
          },
        ],
      },
      {
        name: "OmbraSlide",
        item: "ombra",
        file: "ombra-slides.tsx",
        summary:
          "One item's snap box and a size container for the media. Only the active slide is exposed to assistive technology. Never transform the slide itself: browsers take snap positions from the transformed box. Animate its children instead.",
        renders: 'A `<div role="group" aria-roledescription="slide">`.',
        slot: "ombra-slide",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraSlideProps",
            base: divBase,
            entries: [
              {
                name: "itemId",
                type: "string",
                required: true,
                note: "The item this slide shows. It matches the trigger's itemId.",
              },
            ],
          },
        ],
        dataAttributes: [
          { name: "data-active", note: "`true` while its item is active, `false` otherwise." },
        ],
      },
      {
        name: "OmbraMedia",
        item: "ombra",
        file: "ombra-slides.tsx",
        summary:
          "The full-size media the morph lands on. It takes the largest box of its ratio that fits its parent's size container, centred. Any image renderer inside works: `img`, `picture`, Next.js `Image`. Beside a caption, give it a parent of its own with `container-type: size`.",
        renders: "A `<div>`. Throws outside an `OmbraSlide`.",
        slot: "ombra-media",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraMediaProps",
            base: divBase,
            entries: [
              {
                name: "width",
                type: "number",
                note: "Intrinsic width, in any unit that shares a ratio with height. Zoom stops where the media shows at this width. Give it with `height` to reserve the box before the image loads; without both, the media takes its trigger thumbnail's natural size until the image loads, then the image's, and stays transparent while neither is known.",
              },
              { name: "height", type: "number", note: "Intrinsic height." },
            ],
          },
        ],
        dataAttributes: [
          {
            name: "data-status",
            note: "`loading`, `loaded` or `error`, from the first `<img>` inside. A failed image keeps its box, so style a fallback on `error`; the viewer stays usable.",
          },
        ],
      },
      {
        name: "OmbraVideo",
        item: "ombra",
        file: "ombra-video.tsx",
        summary:
          "A video in a slide, drawn over the poster inside `OmbraMedia`. Put the poster `<img>` first: it is what the morph flies. The video stays transparent until it plays, plays only while its slide is open and active, and pauses on a swipe away or a close, which dissolves its frame into the poster. It shows the browser's controls: a finger swipes and pulls from anywhere on it but the seek bar, and a mouse drag stays with the controls. Leave it out of `OmbraZoom`. Its `preload` hint is `auto` on the active slide, `metadata` on a neighbour and `none` further away, or past the neighbours on a connection that saves data; how much it fetches is up to the browser.",
        renders:
          "A `<video controls playsinline>` over its media. Pass `<source>` elements as children. Throws outside an `OmbraSlide`.",
        slot: "ombra-video",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraVideoProps",
            base: 'Omit<useRender.ComponentProps<"video">, "autoPlay">',
            entries: [
              {
                name: "autoPlay",
                type: "boolean",
                default: "true",
                note: "Plays once its slide is open and active: with sound when the browser allows it, muted when it does not. Never during the open morph. False leaves it for the controls.",
              },
            ],
          },
        ],
        dataAttributes: [
          {
            name: "data-shown",
            note: "`true` once it has played, or its slide opened without autoplay. Until then it is transparent and the poster shows.",
          },
        ],
      },
    ],
  },
  {
    id: "zoom",
    title: "Zoom",
    intro: "Only a slide with an `OmbraZoom` zooms. The buttons drive the active slide's zoom.",
    parts: [
      {
        name: "OmbraZoom",
        item: "ombra",
        file: "ombra-zoom.tsx",
        summary:
          "Makes its slide's media zoomable: pinch, double-tap, ctrl+wheel, trackpad pinch and the `+`, `-` and `0` keys. While it is zoomed, the arrow keys pan it. Wrap the `OmbraMedia`: zoom scales this surface, never the media's resting box. The first zoom past the fitted size raises the `sizes` of each `img[srcset]` inside, so the browser fetches a sharper file.",
        renders: "A `<div>`. Throws outside an `OmbraSlide`.",
        slot: "ombra-zoom",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraZoomProps",
            base: divBase,
            entries: [
              {
                name: "maxScale",
                type: "number",
                note: "The largest scale, relative to the fitted media. Without it, zoom stops where the media shows at its natural size, and media that already fits at that size does not zoom.",
              },
            ],
          },
        ],
      },
      {
        name: "OmbraZoomIn",
        item: "ombra",
        file: "ombra-zoom.tsx",
        summary:
          "Zooms the active photo in one step. Disabled while the active slide has no `OmbraZoom`. Supply visible text or `aria-label`.",
        renders: "A `<button>`.",
        slot: "ombra-zoom-in",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraZoomActionProps",
            base: buttonBase,
            entries: [],
          },
        ],
        dataAttributes: [disabledAttribute],
      },
      {
        name: "OmbraZoomOut",
        item: "ombra",
        file: "ombra-zoom.tsx",
        summary:
          "Zooms the active photo out one step. Disabled while it rests at its fitted size. Supply visible text or `aria-label`.",
        renders: "A `<button>`.",
        slot: "ombra-zoom-out",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraZoomActionProps",
            base: buttonBase,
            entries: [],
          },
        ],
        dataAttributes: [disabledAttribute],
      },
      {
        name: "OmbraZoomReset",
        item: "ombra",
        file: "ombra-zoom.tsx",
        summary:
          "Returns the active photo to its fitted size, as the `0` key does. Disabled while it already rests there. Supply visible text or `aria-label`.",
        renders: "A `<button>`.",
        slot: "ombra-zoom-reset",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraZoomActionProps",
            base: buttonBase,
            entries: [],
          },
        ],
        dataAttributes: [disabledAttribute],
      },
    ],
  },
  {
    id: "controls",
    title: "Controls",
    intro: `Optional parts that read and move the active item. ${renderNote} The caller's \`onClick\` runs first and may call \`event.preventBaseUIHandler()\` to cancel the action.`,
    parts: [
      {
        name: "OmbraPrevious",
        item: "ombra",
        file: "ombra-controls.tsx",
        summary:
          "Goes to the previous item, resetting zoom first. Disabled on the first. Supply visible text or `aria-label`.",
        renders: "A `<button>`.",
        slot: "ombra-previous",
        tables: [
          { kind: "object", title: "Props", of: "OmbraActionProps", base: buttonBase, entries: [] },
        ],
        dataAttributes: [disabledAttribute],
      },
      {
        name: "OmbraNext",
        item: "ombra",
        file: "ombra-controls.tsx",
        summary:
          "Goes to the next item, resetting zoom first. Disabled on the last. Supply visible text or `aria-label`.",
        renders: "A `<button>`.",
        slot: "ombra-next",
        tables: [
          { kind: "object", title: "Props", of: "OmbraActionProps", base: buttonBase, entries: [] },
        ],
        dataAttributes: [disabledAttribute],
      },
      {
        name: "OmbraCounter",
        item: "ombra",
        file: "ombra-controls.tsx",
        summary: "The active item's position. Without children it shows `1 / 12` in digits.",
        renders: "A `<span>`.",
        slot: "ombra-counter",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraCounterProps",
            base: 'Omit<useRender.ComponentProps<"span", OmbraCounterState>, "children">',
            entries: [
              {
                name: "children",
                type: "(state: OmbraCounterState) => ReactNode",
                note: "Formats the text. The state has `activeId`, `index` (zero-based), `position` (one-based, 0 with no active item) and `count`.",
              },
            ],
          },
        ],
        dataAttributes: [
          { name: "data-position", note: "The one-based position, or 0." },
          { name: "data-count", note: "The number of items." },
        ],
      },
      {
        name: "OmbraThumbnails",
        item: "ombra",
        file: "ombra-controls.tsx",
        summary:
          "The thumbnail strip: a horizontal scroller around `OmbraThumbnail`s. It keeps the active thumbnail in view, snaps once the thumbnails overflow, and fades an edge cue in at each end with more beyond. Only the thumbnails within one strip width of its view, and the active one, mount their content; the rest keep their button box. A thumbnail without `aria-label`, or with `aria-labelledby`, keeps its content, since that may be its name. Name it with `aria-label`. With fewer than two items it renders nothing. It keeps a button per photo, so leave it out of [galleries of more than about 1,000](/docs/large-galleries#thumbnail-strip).",
        renders:
          'A `<nav>` inside a `<div data-slot="ombra-thumbnails-frame">`. The children go in a `<div data-slot="ombra-thumbnails-row">`.',
        slot: "ombra-thumbnails",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraThumbnailsProps",
            base: 'useRender.ComponentProps<"nav", OmbraThumbnailsState>',
            entries: [],
          },
        ],
        dataAttributes: [
          {
            name: "data-overflowing",
            note: "`true` once the thumbnails are wider than the strip.",
          },
        ],
      },
      {
        name: "OmbraThumbnail",
        item: "ombra",
        file: "ombra-controls.tsx",
        summary:
          "Goes to its item. It carries `aria-current` while that item is active. Supply `aria-label` or visible text.",
        renders: "A `<button>`.",
        slot: "ombra-thumbnail",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraThumbnailProps",
            base: 'useRender.ComponentProps<"button", OmbraThumbnailState>',
            entries: [
              {
                name: "itemId",
                type: "string",
                required: true,
                note: "The item this thumbnail goes to. It matches the slide's and the trigger's itemId.",
              },
            ],
          },
        ],
        dataAttributes: [
          { name: "data-active", note: "`true` while its item is active, `false` otherwise." },
        ],
      },
      {
        name: "OmbraCaption",
        item: "ombra",
        file: "ombra-caption.tsx",
        summary:
          "The active photo's caption, one line tall so a longer one is cut with an ellipsis instead of pushing the photo. It is the dialog's description unless `described` is false.",
        renders: "A `<div>`, through Base UI's `Dialog.Description` while described.",
        slot: "ombra-caption",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraCaptionProps",
            base: 'Omit<ComponentPropsWithRef<"div">, "children">',
            entries: [
              { name: "children", type: "ReactNode", note: "Text or any node." },
              {
                name: "described",
                type: "boolean",
                default: "true",
                note: "Makes this caption the dialog's description. A second visible copy, such as one on an inactive slide, passes false: a dialog has one description.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "recipes",
    title: "Recipes",
    intro:
      "Lightboxes already written from the parts. They are files in your project: edit the JSX to move, replace or leave out a part.",
    parts: [
      {
        name: "OmbraGallery",
        item: "ombra-gallery",
        file: "ombra-gallery.tsx",
        summary:
          "A grid of thumbnails that opens a viewer with zoom, previous and next, a counter, a caption, a thumbnail strip and chrome.",
        renders: 'A `<div data-slot="ombra-root">` holding the grid, and the viewer in a portal.',
        tables: [
          { kind: "object", title: "Props", of: "OmbraGalleryProps", entries: galleryProps },
          {
            kind: "object",
            title: "Item fields",
            of: "OmbraGalleryItem",
            entries: galleryItemFields,
          },
        ],
      },
      {
        name: "OmbraGalleryGrid",
        item: "ombra-gallery",
        file: "ombra-gallery.tsx",
        summary:
          "The gallery's default layout: columns of equal width, two and three from 768px, each tile in its item's `frame`, stacked without gaps. Each photo goes to the shortest column, so the tiles read in item order from the top, and Tab and the viewer's slides follow that order. Plain CSS grid with no measuring, so it reflows with the page and a close lands on the tile wherever it moved. Set each item's `frame` to its `width / height` for an uncropped masonry.",
        renders: "A `<div>` of `OmbraGalleryTile` triggers. Renders inside `OmbraGallery`.",
        slot: "ombra-gallery-grid",
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "Parameters<typeof OmbraGalleryGrid>[0]",
            entries: [
              {
                name: "className",
                type: "string",
                note: "Class on the grid, merged after the defaults.",
              },
            ],
          },
        ],
      },
      {
        name: "OmbraGalleryTile",
        item: "ombra-gallery",
        file: "ombra-gallery.tsx",
        summary:
          "One gallery trigger: an `OmbraTrigger` button holding the item's cover-cropped thumbnail, named by its `alt`. A video item's tile adds a play badge, shown on hover and focus, or always on touch, and the item's `duration` in a corner when it has one. It is named `Play video:`, its `alt`, and that duration; an `aria-label` you pass replaces the first two, and the duration is still added. Layouts are built from it.",
        renders:
          'The `OmbraTrigger` button (`data-slot="ombra-trigger"`) with an `<img>` and its children.',
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraGalleryTileProps",
            base: 'Omit<OmbraTriggerProps, "itemId" | "className" | "children">',
            entries: [
              {
                name: "item",
                type: "OmbraGalleryItem",
                required: true,
                note: "The photo the tile shows and opens.",
              },
              {
                name: "sizes",
                type: "string",
                default: '"(min-width: 768px) 30vw, 50vw"',
                note: "The thumbnail's `sizes`, for the tile's width in the layout.",
              },
              {
                name: "className",
                type: "string",
                note: "Class on the button, merged after the defaults.",
              },
              {
                name: "children",
                type: "ReactNode",
                note: "Drawn over the photo, such as a count.",
              },
            ],
          },
        ],
      },
      {
        name: "useOmbraGalleryItems",
        item: "ombra-gallery",
        file: "ombra-gallery.tsx",
        summary:
          "The items of the enclosing `OmbraGallery`, for a layout of your own. Throws outside one.",
        renders: "A hook.",
        tables: [],
        returns: "readonly OmbraGalleryItem[]",
      },
      {
        name: "OmbraBento",
        item: "ombra-bento",
        file: "ombra-bento.tsx",
        summary:
          'A gallery layout: one large photo and up to four around it. When the photos outnumber the tiles, the last tile dims its photo under a "+N" count and opens the first photo without a tile. While the viewer is open on a hidden photo, that tile takes the photo, so the close lands on it; once closed, it shows the first hidden photo again.',
        renders: "A `<div>` grid of `OmbraGalleryTile` triggers. Renders inside `OmbraGallery`.",
        slot: "ombra-bento",
        tables: [{ kind: "object", title: "Props", of: "OmbraBentoProps", entries: bentoProps }],
        dataAttributes: [
          {
            name: "data-tiles",
            note: "On the grid: the number of tiles, 1 to 5, which picks the template.",
          },
          { name: "data-overflow", note: "On the overflow tile's button." },
        ],
      },
      {
        name: "OmbraMosaic",
        item: "ombra-mosaic",
        file: "ombra-mosaic.tsx",
        summary:
          'A justified gallery layout: rows of equal height that fill the width, each photo in its `frame`, in reading order. Plain flexbox, so it reflows at any width. With `max` set and more photos than tiles, the last tile dims its photo under a "+N" count and opens the first photo without a tile, as the bento\'s does.',
        renders: "A `<div>` of `OmbraGalleryTile` triggers. Renders inside `OmbraGallery`.",
        slot: "ombra-mosaic",
        tables: [{ kind: "object", title: "Props", of: "OmbraMosaicProps", entries: mosaicProps }],
        dataAttributes: [{ name: "data-overflow", note: "On the overflow tile's button." }],
        cssVariables: [
          {
            name: "--ombra-row-height",
            note: "Read, not set: the target row height. Unset, it is 8rem, and 12rem from 768px. Rows stretch past it to fill the width, up to 1.5 times; a taller row crops its photos.",
          },
        ],
      },
      {
        name: "OmbraAlbum",
        item: "ombra-album",
        file: "ombra-album.tsx",
        summary:
          "One cover that opens the whole album. The header holds the title and every control, the photos render through `<picture>`, and there is no thumbnail strip or zoom.",
        renders:
          'The cover\'s `OmbraTrigger` button, and the viewer in a portal: `OmbraContent` with `data-slot="ombra-album"` and a header with `data-slot="ombra-album-header"`. Nothing without photos.',
        tables: [
          {
            kind: "object",
            title: "Props",
            of: "OmbraAlbumProps",
            entries: albumProps,
          },
          {
            kind: "object",
            title: "Photo fields",
            of: "OmbraAlbumPhoto",
            entries: albumPhotoFields,
          },
        ],
      },
    ],
  },
  {
    id: "helpers",
    title: "Helpers",
    intro:
      "The pieces under the parts, installed as registry items of their own for use outside the viewer.",
    parts: [
      {
        name: "resolveMorphEngine",
        item: "ombra-morph",
        file: "morph.ts",
        summary:
          "The engine that will run for a request: reduced motion fades, and `vt` without `document.startViewTransition` runs FLIP.",
        renders: "A function.",
        tables: [
          {
            kind: "parameters",
            title: "Parameters",
            of: "resolveMorphEngine",
            entries: morphParams,
          },
        ],
        returns: morphEngine,
      },
      {
        name: "useZoom",
        item: "ombra-zoom",
        file: "use-zoom.ts",
        summary:
          "Pinch, double-tap and wheel zoom on a layer inside a scroll track, with the gesture rules the viewer uses. It installs no keyboard handler: the viewer maps `+`, `-` and `0` to `zoomIn`, `zoomOut` and `home`, and the arrow keys to `panBy` while `zoomed`, so wire your own keys the same way. It publishes `--ombra-zoom` on the enclosing dialog.",
        renders: "A hook.",
        tables: [
          { kind: "parameters", title: "Parameters", of: "useZoom", entries: zoomParams },
          {
            kind: "object",
            title: "Returns",
            of: "ReturnType<typeof useZoom>",
            entries: zoomReturns,
          },
        ],
        cssVariables: [
          {
            name: "--ombra-zoom",
            note: "The layer's scale, 1 at its fitted size and below 1 while a pinch shrinks it, on the enclosing `[role=dialog]`.",
          },
        ],
      },
    ],
  },
];

export function listApiParts(): readonly ApiPart[] {
  return apiGroups.flatMap((group) => group.parts);
}
