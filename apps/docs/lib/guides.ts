import { readFileSync } from "node:fs";
import { extname, join } from "node:path";

import { exampleInstallPrompt } from "./agent-prompts";
import type { AgentPrompt } from "./agent-prompts";
import type { CodeLanguage } from "./highlight";
import { exampleGroups } from "./example-catalog";
import { images, largeGalleries, stateAndLifecycle, troubleshooting } from "./concern-guides";
import { installation, introduction, quickStart } from "./getting-started";
import {
  exampleItemName,
  installCommand,
  itemContents,
  registryItem,
  layerInstallCommands,
} from "./install";
import type { Layer } from "./install";
import { apiGroups } from "./item-surface";
import type { ApiPart } from "./item-surface";
import { DOCS_ORIGIN } from "./origin";
import { playground } from "./playground";
import { behaviour, styling } from "./styling-behaviour";
import { partMarkdown } from "./surface-markdown";
import { solid } from "./solid";
import { svelte } from "./svelte";
import { changelog, upgrading } from "./upgrading";
import { vue } from "./vue";
import { webComponents } from "./web-components";

/**
 * Docs pages that are not one registry item: getting started, the anatomy, the composition
 * examples, the styling contract and the behaviour notes.
 * Each page is written once here, so the HTML page and its Markdown version say the same.
 * Text runs may hold `code` in backticks; the page renders those as inline code.
 */
export type GuideBlock =
  | { kind: "text"; text: string }
  | { kind: "list"; items: readonly string[] }
  | { kind: "tree"; text: string }
  /**
   * A file under `apps/docs/examples`, shown with its name or the path a reader would save it
   * at. A route file the docs frame is a path from there into `apps/docs/app`.
   */
  | { kind: "file"; file: string; title?: string }
  /** The command that installs a registry item: shadcn's, or its layer's CLI's. */
  | { kind: "install"; item: string; layer?: Layer }
  /** A prompt to copy into a coding agent, with a variant per framework. */
  | { kind: "prompt"; prompt: AgentPrompt }
  /**
   * A file explained a part at a time. Each step marks the lines from the first that holds
   * `from` to the next that holds `to`.
   */
  | { kind: "walk"; file: string; title: string; steps: readonly WalkStep[] }
  /** One public part's API section, from `item-surface.ts`. */
  | { kind: "api"; part: ApiPart }
  /** A snippet that is not an example file, such as the registry's global CSS. */
  | { kind: "code"; lang: CodeLanguage; title: string; text: string };

export type WalkStep = { id: string; title: string; text: string; from: string; to: string };

export type GuideSection = { id: string; title: string; blocks: readonly GuideBlock[] };

export type Guide = {
  /** The path under `/docs`, without the leading slash. */
  slug: string;
  title: string;
  description: string;
  sections: readonly GuideSection[];
};

export const anatomy: Guide = {
  slug: "anatomy",
  title: "Anatomy",
  description:
    "How Ombra's parts nest, and how stable item IDs connect the triggers, slides and thumbnails.",
  sections: [
    {
      id: "layers",
      title: "Three layers",
      blocks: [
        {
          kind: "list",
          items: [
            "**Parts** are React components, one job each: `OmbraRoot`, `OmbraTrigger`, the dialog shell, the slides, zoom and the controls. A lightbox is the JSX you write with them.",
            "**Recipes** are lightboxes already written from the parts: `OmbraGallery` and `OmbraAlbum`. They are files in your project, so you edit them like any other component.",
            "**Helpers** are the pieces under the parts that you can use on their own: `resolveMorphEngine` from `ombra-morph` and `useZoom` from `ombra-zoom`.",
          ],
        },
        {
          kind: "text",
          text: "Layout, media, captions and controls belong in JSX. Props only configure the part that receives them, so moving, replacing or leaving out a control never needs a new prop.",
        },
      ],
    },
    {
      id: "nesting",
      title: "How the parts nest",
      blocks: [
        {
          kind: "tree",
          text: `OmbraRoot                  state: open, active item, morph
├── OmbraTrigger           one per photo on the page
└── OmbraPortal            runs the viewer
    ├── OmbraBackdrop
    └── OmbraContent       the dialog
        ├── OmbraClose
        ├── OmbraSlides    the scroll-snap track
        │   └── OmbraSlide
        │       └── OmbraZoom      optional
        │           └── OmbraMedia
        │               └── <img>, <picture> or Next.js Image
        └── controls       optional: OmbraPrevious, OmbraNext,
                           OmbraCounter, OmbraThumbnails, OmbraCaption,
                           OmbraTitle`,
        },
        {
          kind: "list",
          items: [
            "`OmbraRoot` owns the state. It renders the dialog root that every trigger and shell part shares, so a composition needs no dialog root of its own. Render one `OmbraPortal` per root.",
            "`OmbraPortal` runs the viewer: the open and close morphs, pull to dismiss, zoom and the keyboard shortcuts. `OmbraBackdrop` and `OmbraContent` take its refs and state attributes.",
            "`OmbraSlides` is a native scroll-snap track. Each `OmbraSlide` is one snap box; `OmbraMedia` fits the photo inside it and is the box the morph lands on.",
            "`OmbraZoom` wraps the media of a slide that can zoom. Leave it out and that slide does not zoom.",
            'Wrap the content\'s children in an element with `data-slot="ombra-sheet"` to have the registry CSS scale and round it while the viewer is pulled to dismiss.',
          ],
        },
      ],
    },
    {
      id: "item-ids",
      title: "Item IDs",
      blocks: [
        {
          kind: "text",
          text: "Items are identified by stable string IDs, never by index. `OmbraRoot` takes the collection in navigation order as `itemIds`; each `OmbraTrigger`, `OmbraSlide` and `OmbraThumbnail` names its item with `itemId`.",
        },
        {
          kind: "list",
          items: [
            "The slides mount only with the viewer, so a closed viewer learns what it can open on from `itemIds`.",
            "A trigger opens its item, and the viewer closes back onto the trigger of the item it shows, even after navigating. With no trigger on the page for that item, the viewer fades out instead of morphing to another photo.",
            "Reordering the collection keeps the open photo open, because the ID follows it.",
            "`useOmbraState()` returns `open`, `phase`, `activeId`, `index` and `itemIds`, for titles, captions and announcements you render around the parts.",
          ],
        },
      ],
    },
    {
      id: "labels",
      title: "Labels",
      blocks: [
        {
          kind: "text",
          text: "Ombra ships no visible text. Name the dialog with `aria-label` on `OmbraContent` or an `OmbraTitle` inside it, and give every icon-only control an `aria-label` in your own language.",
        },
      ],
    },
    {
      id: "next",
      title: "Examples",
      blocks: [
        {
          kind: "list",
          items: [
            "[Minimal lightbox](/docs/examples/minimal): the root, triggers, shell, slides, media and close.",
            "[Full gallery](/docs/examples/full-gallery): `OmbraGallery` written out from the parts, with zoom and every control.",
            "[Album](/docs/examples/album): `OmbraAlbum` written out from the parts. One cover opens the collection.",
            "[Changes in JSX](/docs/examples/jsx-changes): move the controls, swap the image renderer, and leave out zoom or the thumbnail strip.",
            "[Controlled state](/docs/examples/controlled): `open` and the active item held by the page around the lightbox.",
            "[Video](/docs/examples/video): photos and videos in one gallery, with a play badge and autoplay once the viewer opens.",
            "[Recipes](/docs/recipes): `OmbraGallery` and `OmbraAlbum` as editable starting points.",
            "[Single image](/docs/examples/single-image), [cropped thumbnails](/docs/examples/cropped-thumbnails), [bento and mosaic](/docs/examples/bento-and-mosaic), [custom chrome](/docs/examples/custom-chrome) and [thumbnails and captions](/docs/examples/thumbnails-and-captions): common layouts, each ready to install.",
            "[Open from another element](/docs/examples/view-all-photos), [outside controls](/docs/examples/outside-controls) and [Next.js modal routes](/docs/examples/modal-routes): the viewer opened, moved and closed from outside it.",
            "[Load more](/docs/examples/load-more), [live feed](/docs/examples/live-feed), [virtualized feed](/docs/examples/virtualized-feed), [endless feed](/docs/examples/endless-feed) and [reduced motion](/docs/examples/reduced-motion): photos that change while the viewer is open, a feed that only mounts the rows in view, one that never ends, and the `fade` engine beside `flip`. [Planned pages](/docs/planned-examples) wait on features that have not shipped.",
          ],
        },
      ],
    },
  ],
};

const photosFile: GuideBlock = { kind: "file", file: "photos.ts" };

const EXAMPLES = "examples/";

/** `a`, `a and b`, `a, b and c`. */
function listed(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * An example page, opened by the command that installs it. The page names its item, so an
 * example without one fails the build.
 */
function withInstall(guide: Guide): Guide {
  const name = exampleItemName(guide.slug.slice(EXAMPLES.length));
  const item = registryItem(name);

  if (!item) throw new Error(`No registry item ${name} for /docs/${guide.slug}`);

  const { directory, dependencies, registryDependencies } = itemContents(item);
  const quote = (entry: string) => `\`${entry}\``;
  // A registry dependency is another item's URL, such as `…/r/ombra-bento.json`.
  const items = registryDependencies.map((url) => quote(url.slice(url.lastIndexOf("/") + 1, -5)));

  const installed = listed([
    `the ${listed(items)} item${items.length > 1 ? "s" : ""}`,
    ...dependencies.map(quote),
  ]);

  const install: GuideSection = {
    id: "install",
    title: "Install",
    blocks: [
      {
        kind: "text",
        text: `Add the example to your project. The command copies its source into \`${directory}\` and installs ${installed} with it. Its media are files on this site, so swap them for your own.`,
      },
      { kind: "install", item: name },
    ],
  };

  const withYourAgent: GuideSection = {
    id: "agent-prompt",
    title: "With your agent",
    blocks: [
      {
        kind: "text",
        text: "Copy this prompt into your coding agent to have it install the example and fit it to your page.",
      },
      {
        kind: "prompt",
        prompt: exampleInstallPrompt({
          title: guide.title,
          description: guide.description,
          item,
          markdownPath: guideMarkdownPath(guide),
        }),
      },
    ],
  };

  return { ...guide, sections: [withYourAgent, install, ...guide.sections] };
}

const typecheckNote =
  "The docs app typechecks these files against the registry source, and the demo above renders them.";

const plainSourceNote: GuideBlock = { kind: "text", text: typecheckNote };

const sourceNote: GuideBlock = {
  kind: "text",
  text: `${typecheckNote} The icons come from \`lucide-react\`; any icon works.`,
};

const minimal: Guide = {
  slug: "examples/minimal",
  title: "Minimal lightbox",
  description:
    "The smallest lightbox built from the parts: triggers, the dialog shell, slides, media and a close button.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [plainSourceNote, { kind: "file", file: "minimal-lightbox.tsx" }, photosFile],
    },
    {
      id: "what-it-does",
      title: "What it does",
      blocks: [
        {
          kind: "list",
          items: [
            "A press on a thumbnail morphs it into the viewer. Swipe, scroll sideways on a trackpad, or use the arrow keys to move between photos.",
            "Close with the button, Escape, or a pull up or down. The viewer morphs back onto the thumbnail of the photo it shows.",
            "There is no `OmbraZoom`, so the photos do not zoom, and no controls beyond close.",
            "`aria-label` on `OmbraContent` names the dialog. Each slide is named after its photo, so the image itself has empty `alt`.",
          ],
        },
      ],
    },
  ],
};

const fullGallery: Guide = {
  slug: "examples/full-gallery",
  title: "Full gallery",
  description:
    "The minimal lightbox plus zoom, previous and next, a counter, a caption, a thumbnail strip and chrome. This is OmbraGallery written out from the parts.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [
        {
          kind: "text",
          text: "The docs app typechecks these files against the registry source, and the demo above renders them. The icons come from `lucide-react`; any icon works.",
        },
        { kind: "file", file: "full-gallery.tsx" },
        photosFile,
      ],
    },
    {
      id: "what-it-adds",
      title: "What it adds",
      blocks: [
        {
          kind: "list",
          items: [
            "`OmbraZoom` around each slide's media: pinch, double-tap, Ctrl and the wheel, or the zoom buttons. Zoom stops where the photo shows at its natural size.",
            "`OmbraPrevious`, `OmbraNext` and `OmbraCounter`. The buttons disable themselves at the ends.",
            "`OmbraCaption` is the dialog description. `OmbraTitle` names the dialog after the photo on screen, read through `useOmbraState()`, so `Viewer` is a child of the root.",
            "`OmbraThumbnails` is a named navigation strip. With a single photo it renders nothing.",
            "`OmbraChrome` marks the regions a tap on the photo hides and a second tap shows.",
            "The `ombra-sheet` wrapper scales and rounds while the viewer is pulled to dismiss.",
          ],
        },
        {
          kind: "text",
          text: "The `OmbraGallery` recipe adds two things this example leaves out: it decodes the neighbouring photos ahead of a swipe, and it announces each photo's caption with the slide number.",
        },
      ],
    },
  ],
};

const album: Guide = {
  slug: "examples/album",
  title: "Album",
  description:
    "One cover opens the whole collection, with the title and every control in a custom header, photos in a picture element, and no zoom or thumbnail strip. This is OmbraAlbum written out from the parts.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "album.tsx" }, photosFile],
    },
    {
      id: "how-it-differs",
      title: "How it differs from the full gallery",
      blocks: [
        {
          kind: "list",
          items: [
            "There is one `OmbraTrigger`, for the cover. `itemIds` still lists every photo, so the viewer can move through them, and it closes back onto the cover from the first photo. From any other photo it fades out, because no trigger on the page shows that photo.",
            "The header holds `OmbraTitle`, the counter, previous, next and close. `OmbraCounter` takes a function child to word the count.",
            "Each slide renders a `<picture>` inside `OmbraMedia`. The picture lays out as its image, so the image carries the sizing classes itself.",
            "Each slide carries its own `OmbraCaption`, so the caption moves with its photo. `described` marks the active slide's caption as the dialog description.",
            "There is no `OmbraZoom`, no zoom buttons and no `OmbraThumbnails`.",
          ],
        },
      ],
    },
  ],
};

const jsxChanges: Guide = {
  slug: "examples/jsx-changes",
  title: "Changes in JSX",
  description:
    "Moving a control, swapping the image renderer, or leaving out zoom or the thumbnail strip is an edit to your JSX, never a new prop. This example does all four to the full gallery.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "jsx-changes.tsx" }, photosFile],
    },
    {
      id: "changes",
      title: "The changes",
      blocks: [
        {
          kind: "list",
          items: [
            "**Move the controls.** Previous, the counter, next and close sit in one bar under the photo. A control works wherever it renders inside `OmbraContent`; wrap it in `OmbraChrome` if a tap on the photo should hide it.",
            "**Swap the image renderer.** `OmbraMedia` fits whatever image it holds: a native `<img>` (the [full gallery](/docs/examples/full-gallery)), a `<picture>` (the [album](/docs/examples/album)), or Next.js `Image`, as here. Give `OmbraMedia` the photo's intrinsic `width` and `height`, so it fits the box before the file loads.",
            "**Leave out zoom.** Drop `OmbraZoom` and the zoom buttons. A slide without `OmbraZoom` does not zoom, so you can also keep it on some slides only.",
            "**Leave out the thumbnail strip.** Drop `OmbraThumbnails`. Nothing else refers to it.",
          ],
        },
        {
          kind: "text",
          text: "Next.js `Image` renders a single `<img>` with a resized `srcset`, so the morph and the fit treat it like any other image.",
        },
      ],
    },
  ],
};

const controlled: Guide = {
  slug: "examples/controlled",
  title: "Controlled state",
  description:
    "The page holds whether the viewer is open and which photo it shows, through the root's open and activeId props and their callbacks. Buttons outside the lightbox open it on any photo.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "controlled.tsx" }, photosFile],
    },
    {
      id: "how-it-works",
      title: "How it works",
      blocks: [
        {
          kind: "list",
          items: [
            "With `open` set, the lightbox never opens or closes by itself. A trigger, the close button, Escape and a pull each call `onOpenChange`, and the viewer moves only once the parent passes the new value.",
            "With `activeId` set, a swipe, the keys and the arrows call `onActiveIdChange`, and the parent decides which photo shows. A pressed trigger asks for its photo first, then asks to open.",
            "Setting both from outside, as the buttons above do, opens the viewer on that photo. It morphs from that photo's trigger.",
            "A parent may refuse a request by not changing its state. A request from a trigger waits about a second for the answer, so the parent can also decide asynchronously. When you control both, accept the trigger's `activeId` along with `open`: an `open` that arrives alone opens the viewer on the photo the parent still holds.",
            "Each pair works on its own: control only `open`, or only `activeId`, and the root keeps the other.",
          ],
        },
        {
          kind: "text",
          text: "The example keeps its state in `useReducer`, with actions named after what happened. Any state holder works, as long as it passes the value back.",
        },
      ],
    },
  ],
};

const video: Guide = {
  slug: "examples/video",
  title: "Video",
  description:
    "Photos and videos in one gallery. A video tile shows a play badge, its poster morphs into the viewer, and the video plays once it lands.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [
        {
          kind: "text",
          text: "The docs app typechecks this file against the registry source, and the demo above renders it. A `video` on an item makes it a video; its image fields are the poster.",
        },
        { kind: "file", file: "video-gallery.tsx" },
      ],
    },
    {
      id: "how-it-works",
      title: "How it works",
      blocks: [
        {
          kind: "list",
          items: [
            "A video tile shows a play badge. Where a pointer can hover, it fades in on hover and on keyboard focus; on touch it always shows. With a `duration` in seconds, the tile shows the length in a corner, as `0:07`. The tile is named `Play video:`, the item's `alt`, and that length, so a voice command that reads the tile still matches. In the strip under the viewer, a video's thumbnail carries a small play mark.",
            "The poster is what morphs, so every engine opens a video as it opens a photo. `OmbraVideo` draws the video over the poster and stays transparent until playback starts.",
            "Playback starts once the open lands: with sound when the browser allows it, muted when it does not. The browser's own controls unmute it.",
            'The active video asks the browser to buffer (`preload="auto"`), a neighbouring video to fetch only its metadata (`metadata`), and one further away nothing (`none`), while neighbouring photos decode in full. On a connection that saves data, only the active slide is asked to load. `preload` is a hint: how much each browser fetches is up to it.',
            "A swipe to another slide pauses the video. A close pauses it too, and the FLIP close dissolves the frame on screen into the poster on the way back to the thumbnail.",
            "A video slide has no `OmbraZoom`, so it does not zoom and the zoom buttons disable themselves.",
            "On touch, swipe sideways on the video to change slide and pull it up or down to close. A drag that starts on the seek bar, or in the strip along the video's bottom edge, only seeks. A mouse drag on the video stays with its controls: use the arrows, the close button or Escape.",
          ],
        },
        {
          kind: "text",
          text: "The clips come from Sintel, © Blender Foundation (durian.blender.org), under Creative Commons Attribution 3.0. The photographs come from Unsplash.",
        },
      ],
    },
  ],
};

/** The data files of the examples with twelve photos. */
const landscapeFiles: readonly GuideBlock[] = [{ kind: "file", file: "landscapes.ts" }, photosFile];

const singleImage: Guide = {
  slug: "examples/single-image",
  title: "Single image",
  description:
    "One photo, such as an article hero, that opens into a viewer of its own. There is nowhere to go from it, so the viewer has no previous, next or thumbnail strip.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "single-image.tsx" }],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "`itemIds` holds one ID, and one `OmbraTrigger` opens it. The trigger crops the photo to the article's shape; the viewer shows all of it.",
            "The viewer keeps what a single photo needs: close, `OmbraZoom` and the caption. The arrow keys and a sideways swipe have nowhere to go, so leaving out previous, next and the strip loses nothing.",
            "`aria-label` on `OmbraContent` names the dialog after the photo, and `OmbraCaption` describes it. The image inside has empty `alt`, so the name is not read twice.",
            "Each single photo on a page gets its own `OmbraRoot`: a second hero, or an avatar, is a second root with its own ID.",
          ],
        },
      ],
    },
  ],
};

const croppedThumbnails: Guide = {
  slug: "examples/cropped-thumbnails",
  title: "Cropped thumbnails",
  description:
    "Square grid tiles that open landscape and portrait photos at their full shape. The crop belongs to the tile; the viewer always shows the whole photo.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [
        plainSourceNote,
        { kind: "file", file: "cropped-thumbnails.tsx" },
        ...landscapeFiles,
      ],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "Each tile is an `OmbraGalleryTile` with `aspect-square`, and its image covers the square. The road and the falls are portrait; the rest are landscape.",
            "The morph flies the visible square and uncrops it on the way, so a portrait photo grows taller than its tile and a landscape one wider. On close it crops back into the square it left.",
            "The grid is a layout of its own: `useOmbraGalleryItems()` reads the gallery's items and renders a tile for each, in item order. `OmbraGallery` still provides the viewer.",
            "`frame` sets a tile's shape in the gallery's built-in layouts. A layout of your own decides its tiles' shape itself, as this one does.",
          ],
        },
      ],
    },
  ],
};

const bentoAndMosaic: Guide = {
  slug: "examples/bento-and-mosaic",
  title: "Bento and mosaic",
  description:
    'Twelve photos twice: as a bento of five tiles whose last one reads "+8", and as a justified mosaic of eight whose last one reads "+5".',
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [
        {
          kind: "text",
          text: `${typecheckNote} The example installs the \`ombra-bento\` and \`ombra-mosaic\` layouts with it.`,
        },
        { kind: "file", file: "bento-and-mosaic.tsx" },
        ...landscapeFiles,
      ],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            '**The bento** shows `max` tiles, five by default. With more photos than tiles, the last tile dims its photo under a "+N" count and opens the first photo without a tile. `overflowLabel` words its accessible name.',
            "While the viewer is open on a photo without a tile, the overflow tile takes that photo, so the close lands on it. Once closed, it shows the first hidden photo again.",
            "**The mosaic** justifies each full row: its tiles share one height and fill the width, each in its photo's `frame`. The last row keeps the target height, set with `--ombra-row-height`. A wide photo alone in a row on a narrow screen stops at one and a half times that height, and its tile crops it.",
            'The mosaic takes the same `max` and `overflowLabel`, with no limit by default. Here `max={8}` turns the eighth tile into "+5". That tile keeps its first photo\'s shape while it shows another one, so the rows stay put behind the open viewer.',
            "Each layout is the child of its own `OmbraGallery`, and each gallery is a lightbox of its own: the viewer moves through all twelve photos from either one.",
          ],
        },
      ],
    },
  ],
};

const customChrome: Guide = {
  slug: "examples/custom-chrome",
  title: "Custom chrome",
  description:
    "A viewer whose header reads the album's title and the count, with every control in one bar at the bottom and no thumbnail strip.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "custom-chrome.tsx" }, ...landscapeFiles],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "The header holds `OmbraTitle`, which names the dialog, and `OmbraCounter`, worded with a function child as `3 / 12`. It holds no buttons.",
            "Previous, zoom out, zoom in, next and close sit in one pill at the bottom, within reach of a thumb. Each control works wherever it renders inside `OmbraContent`.",
            "Both bars are `OmbraChrome`, so a tap on the photo hides them and a second tap shows them.",
            "There is no `OmbraThumbnails`. Leaving it out is the whole change; nothing else refers to it.",
          ],
        },
      ],
    },
  ],
};

const thumbnailsAndCaptions: Guide = {
  slug: "examples/thumbnails-and-captions",
  title: "Thumbnails and captions",
  description:
    "Captioned tiles on the page, and a viewer with the photo's caption, a counter and a thumbnail strip under the photo.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [
        sourceNote,
        { kind: "file", file: "thumbnails-and-captions.tsx" },
        ...landscapeFiles,
      ],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "Each tile is a `figure` whose `figcaption` sits outside the trigger, so only the photo morphs.",
            "`OmbraCaption` shows the active photo's caption, read through `useOmbraState()`, and is the dialog's description. It holds one line and cuts a longer caption with an ellipsis.",
            "`OmbraThumbnails` keeps the active thumbnail in view and snaps once the thumbnails overflow it. Each `OmbraThumbnail` here is wider than the default square, set with a class.",
            "The caption, the count and the strip share one `OmbraChrome`, so a tap on the photo hides them together.",
          ],
        },
      ],
    },
  ],
};

const viewAllPhotos: Guide = {
  slug: "examples/view-all-photos",
  title: "Open from another element",
  description:
    'A listing shows three of its twelve photos, and a "View all photos" button that is not a thumbnail opens the viewer on the first one.',
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "view-all-photos.tsx" }, ...landscapeFiles],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "The button is a plain `<button>`, not an `OmbraTrigger`. It sets `open` and `activeId` on the root, which the page controls, so the viewer opens on the first photo.",
            "An opening with no pressed trigger morphs from the active photo's trigger when the page has one, as here. With none, it fades in.",
            "The close lands on the thumbnail of the photo on screen. Nine of the twelve photos have no tile, so closing on one of those fades out, and focus goes back to the nearest trigger.",
            "The thumbnail strip reaches every photo, including the ones the listing leaves out.",
          ],
        },
      ],
    },
  ],
};

const outsideControls: Guide = {
  slug: "examples/outside-controls",
  title: "Outside controls",
  description:
    "A list beside the photos selects the active one, and a keyboard shortcut opens and closes the viewer on it. The page holds both values; the viewer follows.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "outside-controls.tsx" }, photosFile],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "The radio list sets `activeId`, and the selected tile shows a ring. The root keeps no copy, so the list and the viewer always agree.",
            "V opens the viewer on the selected photo, and V again closes it. The shortcut changes `open` from an `onKeyDown` on the demo and another on `OmbraContent`, so it only listens while focus is in the list, the photos or the viewer. It ignores a V typed into a field or pressed with a modifier.",
            "In the viewer, previous, next and the arrow keys ask for another photo through `onActiveIdChange`. The page accepts, so after a close the list shows the photo you ended on.",
            "Escape, the close button and a pull ask through `onOpenChange`, the same request the shortcut answers itself.",
          ],
        },
      ],
    },
  ],
};

/** The route files, at the paths a reader saves them under in their app. */
const routeFile = (route: string): GuideBlock => ({
  kind: "file",
  file: `../app/examples/modal-routes/${route}`,
  title: `app/gallery/${route}`,
});

const modalRoutes: Guide = {
  slug: "examples/modal-routes",
  title: "Next.js modal routes",
  description:
    "Each photo has its own URL. From the grid it opens in the viewer as an intercepted route; opened directly, the same URL renders the photo's full page.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [
        {
          kind: "text",
          text: `${typecheckNote} The example belongs in a Next.js App Router app, where the command also writes the route files under \`app/gallery\`. Rename the folder as you like; the components read it from the URL. The demo above frames the same files, served at \`/examples/modal-routes\`.`,
        },
        { kind: "file", file: "modal-routes.tsx" },
        photosFile,
        routeFile("layout.tsx"),
        routeFile("page.tsx"),
        routeFile("@modal/default.tsx"),
        routeFile("@modal/(.)photo/[id]/page.tsx"),
        routeFile("photo/[id]/page.tsx"),
      ],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "Each tile is an `OmbraTrigger` rendered as a Next.js `Link`, so it has a real URL: a press pushes it, and a middle click opens the full page in a new tab.",
            "`@modal/(.)photo/[id]` intercepts that navigation from the grid, so the grid stays on screen. The route renders nothing: the layout reads the slot with `useSelectedLayoutSegments` and opens the viewer on its photo.",
            "The viewer lives in the layout, not in the intercepted route, so it is still there to morph back once Back has removed the route.",
            "Previous and next replace the URL rather than push it, so one Back closes the viewer from any photo. Escape, the close button and a pull go back.",
            "A URL opened directly, reloaded or shared skips the interception and renders `photo/[id]`, the photo's own page.",
            "With Cache Components on, Next.js prerenders the intercepted route before it knows the photo, so anything that reads the URL above it, `PhotoRoutes` included, needs a `Suspense` boundary. The layout has one; a component of yours that reads the URL in a parent layout needs one too.",
          ],
        },
      ],
    },
  ],
};

const loadMore: Guide = {
  slug: "examples/load-more",
  title: "Load more",
  description:
    "A gallery that loads its photos a page at a time, from a button on the page or by reaching the last photo in the viewer. New photos join the open viewer.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "load-more.tsx" }, ...landscapeFiles],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "`itemIds` grows as each page arrives. The root registers the new items while the viewer is open, and their slides mount next to the one on screen, so a swipe carries on into them.",
            "The viewer reads `useOmbraState()` to tell when it shows the last photo, and asks for the next page there. A timer stands in for the request to your API.",
            '`OmbraCounter` counts the photos loaded so far. Its function child adds a "+" while more remain.',
            "The page keeps its own Load more button. Both ask the same reducer, which ignores a request while a page is on its way.",
          ],
        },
      ],
    },
  ],
};

const liveFeed: Guide = {
  slug: "examples/live-feed",
  title: "Live feed",
  description:
    "A feed that changes under an open viewer: it reverses its order, and the photo on screen can be removed. The viewer keeps its place by item ID.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "live-feed.tsx" }, ...landscapeFiles],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "The root knows items by ID, never by position. When the order changes, the viewer stays on the same photo and the counter shows its new position.",
            "When the photo on screen is removed, the viewer moves to the next one, or to the one before it at the end of the feed. Closing then lands on that photo's tile.",
            "The two buttons in the header stand in for changes from a server, such as a post taken down while someone looks at it. A change pushed from your server works the same way, as long as `itemIds`, the triggers and the slides all come from the updated feed.",
            "The page renders the triggers and the slides from the same array, so both follow each change. Remove is disabled on the last photo left.",
          ],
        },
      ],
    },
  ],
};

const virtualizedFeed: Guide = {
  slug: "examples/virtualized-feed",
  title: "Virtualized feed",
  description:
    "A feed of 1,200 photos where only the rows in view are on the page. Closing the viewer far from where it opened scrolls the feed to the photo and lands on its tile.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "virtualized-feed.tsx" }, ...landscapeFiles],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "The feed renders only the rows near its scroll position, with [TanStack Virtual](https://tanstack.com/virtual). Any virtualizer works: Ombra never imports it, and the example installs it for itself.",
            "`itemIds` lists all 1,200 posts, so the root knows every item whether its trigger is mounted or not, and a row that scrolls away never changes the open viewer.",
            "`revealItem` on `OmbraRoot` scrolls the feed to a post whose trigger is not mounted. The viewer calls it while it is open, each time it moves to a post with no tile on the page, and again when it closes.",
            "The close waits a few frames for the tile to mount and hold still, then morphs onto it, and focus returns to that tile. Return a Promise to make it wait for something first, or `false` for a post the feed cannot show, which fades. A tile that has not arrived within a second fades too.",
            "The feed scrolls inside its own box. The viewer locks the page's scroll while it is open, so a virtualizer that follows the window scroll may not be able to move.",
          ],
        },
      ],
    },
  ],
};

const messageGalleries: Guide = {
  slug: "examples/message-galleries",
  title: "Message galleries",
  description:
    "A chat of 200 messages with one root. Each photo carries its message as the payload, so the viewer moves through that message's photos only.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "message-galleries.tsx" }, ...landscapeFiles],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "Each `OmbraTrigger` passes its message's ID as `payload`. `itemIds` is a function of that payload, so the root builds the pressed message's collection, and the counter and the arrows stay inside it.",
            "The viewer reads the payload with `useOmbraPayload()` and renders that message's slides. The payload stays after the close, so the closing morph and Forward keep the same message.",
            "Item IDs are unique across the whole chat: a photo sent twice gets an ID per message.",
            "Triggers read none of the viewer's state, so opening, swiping and closing never render a message bubble again. A chat of thousands of messages costs no more while the viewer is open.",
            "`OmbraHistory` gives the open viewer a history entry: Back closes it onto the photo's bubble. For a deep link, pass the message that holds the linked photo as `defaultPayload`.",
          ],
        },
      ],
    },
  ],
};

const endlessFeed: Guide = {
  slug: "examples/endless-feed",
  title: "Endless feed",
  description:
    "A feed that never ends. The page loads the next photos as you scroll, the open viewer fetches them a few photos before the last, and newer photos join before the one on screen without moving it.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "endless-feed.tsx" }, ...landscapeFiles],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "Fetch ahead: the viewer reads `useOmbraState()` and asks for the next page once the photo on screen is three from the last, so the page has usually arrived before a swipe reaches the end. A timer stands in for the request to your API, and the reducer ignores a request while one is on its way.",
            "`itemIds` grows while the viewer is open, at either end. The photo on screen never moves, at rest or mid-swipe: photos added after it extend the track, and photos added before it shift the track by whole slides in the same frame.",
            "`OmbraSlides` takes a renderer, `(index, itemId) => <OmbraSlide>`, so the viewer renders only the slides near the one on screen and never maps the whole feed. Each slide finds its photo from its item ID.",
            "The page loads more as its end scrolls into view, with an `IntersectionObserver` on a sentinel after the grid. The sentinel is new for each page, so one still in view asks again once the page lands.",
          ],
        },
      ],
    },
  ],
};

const reducedMotion: Guide = {
  slug: "examples/reduced-motion",
  title: "Reduced motion",
  description:
    "The same photos in two lightboxes, one with the flip morph and one with fade, to compare them. With reduced motion turned on, both fade.",
  sections: [
    {
      id: "source",
      title: "Source",
      blocks: [sourceNote, { kind: "file", file: "reduced-motion.tsx" }, photosFile],
    },
    {
      id: "what-this-shows",
      title: "What this shows",
      blocks: [
        {
          kind: "list",
          items: [
            "`morph` on `OmbraRoot` picks the engine for that lightbox. `flip` flies the thumbnail into place and crops or uncrops it on the way; `fade` fades the viewer in over the page and the photo with it.",
            "When the system asks for reduced motion (`prefers-reduced-motion: reduce`), every engine runs `fade`. You do not check the setting yourself.",
            "Pull to dismiss and the swipe between photos follow the finger in both, since they are motion the person makes.",
            "Each lightbox is a root of its own, so the two engines sit side by side on one page.",
          ],
        },
      ],
    },
  ],
};

/** Common layouts, the viewer driven from outside it, and photos that change, each ready to install. */
export const scenarioExamples: readonly Guide[] = [
  singleImage,
  croppedThumbnails,
  bentoAndMosaic,
  customChrome,
  thumbnailsAndCaptions,
  viewAllPhotos,
  outsideControls,
  modalRoutes,
  loadMore,
  liveFeed,
  virtualizedFeed,
  messageGalleries,
  endlessFeed,
  reducedMotion,
].map(withInstall);

/** Examples and guides that wait on a feature, each linked to the issue that blocks it. */
export const plannedExamples: Guide = {
  slug: "planned-examples",
  title: "Planned pages",
  description:
    "Examples and guides that wait on a feature Ombra has not shipped yet. Each links to the issue that blocks it.",
  sections: [
    {
      id: "planned",
      title: "Examples",
      blocks: [
        {
          kind: "list",
          items: [
            "**Next.js Image with blur placeholders and unknown sizes**: `next/image` triggers and slides, and photos whose size is not known before they load. Blocked by [MAR-216: a Next.js Image recipe](https://linear.app/marciobarrios/issue/MAR-216) and [MAR-38: unknown sizes and other edge cases](https://linear.app/marciobarrios/issue/MAR-38).",
            "**Themes**: polished themes for the viewer, beyond the page's light and dark colours. Blocked by [MAR-36: optional polished themes](https://linear.app/marciobarrios/issue/MAR-36).",
            "**Right to left**: a gallery in a right-to-left page, with swipes and arrows that follow the reading direction. The viewer follows a right-to-left page; the example waits on [MAR-606: a right-to-left example](https://linear.app/marciobarrios/issue/MAR-606).",
          ],
        },
      ],
    },
    {
      id: "planned-guides",
      title: "Guides",
      blocks: [
        {
          kind: "list",
          items: [
            "**Content Security Policy**: running under a policy that forbids inline styles. Blocked by [MAR-85: work under a strict style CSP](https://linear.app/marciobarrios/issue/MAR-85).",
            "**Low-end devices and Low Power Mode**: a lighter open and close where a device cannot hold the frame rate. Blocked by [MAR-34: low-end device and Low Power Mode fallback](https://linear.app/marciobarrios/issue/MAR-34).",
          ],
        },
      ],
    },
  ],
};

/** A product scenario's page: its source, at `examples/<slug>.tsx`, and what it shows. */
function scenario(
  slug: string,
  title: string,
  description: string,
  shows: readonly string[],
  sourceNote: GuideBlock = plainSourceNote,
): Guide {
  return {
    slug: `${EXAMPLES}${slug}`,
    title,
    description,
    sections: [
      {
        id: "source",
        title: "Source",
        blocks: [sourceNote, { kind: "file", file: `${slug}.tsx` }, ...landscapeFiles],
      },
      { id: "what-this-shows", title: "What this shows", blocks: [{ kind: "list", items: shows }] },
    ],
  };
}

/** Whole product pages, each built on the gallery recipe with a layout of its own. */
export const productExamples: readonly Guide[] = [
  scenario(
    "product-gallery",
    "Product gallery",
    "A product page whose variant switch swaps the set of photos. The viewer zooms, so a shopper can check the detail.",
    [
      "Each variant holds its own items. Choosing one passes the other set to `OmbraGallery`, and the page, the viewer and the slides follow it. Build each set once, so a variant shown before gets the same items back.",
      "The layout reads the variant's items with `useOmbraGalleryItems()`: the first is a large `OmbraGalleryTile`, the rest a row of smaller ones. Every tile is a trigger.",
      "The gallery's viewer wraps each photo in `OmbraZoom`: pinch, double-tap or the zoom buttons magnify it, up to the photo's natural size.",
      "The variant is a radio group in `useReducer`, with the action named after what happened: `variant-chosen`.",
    ],
  ),
  scenario(
    "chat-attachments",
    "Chat attachments",
    "Photos in message bubbles inside a scrolling conversation. Every attachment opens one viewer that moves through the whole thread.",
    [
      "One `OmbraGallery` holds the conversation, and its items are every attachment in the order it was sent, so the viewer moves from one message's photos to the next.",
      "The messages scroll inside their own container. `flex-col-reverse` starts it at the newest message without any script.",
      "The close lands on the bubble of the photo on screen. If that bubble has scrolled out of view, the viewer scrolls the conversation to it first; if it still cannot show it, the viewer fades out instead of flying to the wrong place.",
      "A bubble lays out one photo wide and two or three as squares. Each is an `OmbraGalleryTile`, cropped by the bubble; the viewer shows the whole photo.",
      "`thumbnails={false}` leaves out the strip, which would repeat the thread.",
    ],
  ),
  scenario(
    "article",
    "Article",
    "Images inline in an article's text, each opening the same viewer, which moves through them in reading order.",
    [
      "The article is the child of one `OmbraGallery`, so every image in it is a trigger of the same viewer. The items list the photos in reading order, which is the order the viewer moves through.",
      "Each image is a `figure` whose `figcaption` sits outside the trigger, so only the photo morphs. A wide photo, a pair and a floated portrait each crop the photo to the text; the viewer shows all of it.",
      "`thumbnails={false}` leaves out the strip. Previous, next and the counter are enough for a few photos.",
    ],
  ),
  scenario(
    "listing",
    "Listing",
    'A listing with one large hero photo and a "Show all photos" button that reveals the rest in a grid under it.',
    [
      "The hero is the first item's `OmbraGalleryTile`. The button sits beside it, not inside it, so the trigger holds only its photo.",
      "The button reveals a grid of the other photos, with `aria-expanded` and `aria-controls` on it. The reveal lives in `useReducer`, with the actions `show-all-pressed` and `show-fewer-pressed`.",
      "The viewer moves through every photo whether the grid shows or not, because `items` lists them all. Closed from a photo with no tile on the page, it fades out instead of morphing.",
    ],
  ),
  scenario(
    "social-feed",
    "Social feed",
    "Several posts on one page, each with its own gallery. A post's viewer moves through that post's photos only.",
    [
      "Each post renders its own `OmbraGallery`, and so its own `OmbraRoot`. The roots know nothing of each other: opening one post's photos never shows another post's.",
      "Item IDs only need to be unique within a root. Here they are unique across the page too, which keeps a photo's trigger and slide easy to find.",
      'Each post lays out its photos with `OmbraBento`. `max={4}` caps a post at four tiles: the third post has six photos, so its fourth tile reads "+3" and opens the first photo without a tile, and that post\'s viewer still moves through all six.',
      "A post with one photo has nowhere to go: its viewer leaves out the thumbnail strip, and previous and next stay disabled.",
    ],
    {
      kind: "text",
      text: `${typecheckNote} The example installs the \`ombra-bento\` layout with it.`,
    },
  ),
].map(withInstall);

export const recipes: Guide = {
  slug: "recipes",
  title: "Recipes",
  description:
    "OmbraGallery and OmbraAlbum are lightboxes already written from the parts. They install as files in your project, so they are starting points to edit, not components to configure.",
  sections: [
    {
      id: "source",
      title: "Usage",
      blocks: [
        {
          kind: "text",
          text: "The demo above renders both recipes, and the gallery cropped, as a masonry and in its two other layouts, from this file. Each recipe is a registry item of its own, which installs the `ombra` parts with it: `ombra-gallery` adds `components/ombra/ombra-gallery.tsx` and `components/ombra/gallery-layout.ts`, and `ombra-album` adds `components/ombra/ombra-album.tsx`. The layouts are the `ombra-bento` and `ombra-mosaic` items, which install `ombra-gallery`.",
        },
        { kind: "file", file: "recipes.tsx" },
        photosFile,
      ],
    },
    {
      id: "gallery",
      title: "OmbraGallery",
      blocks: [
        {
          kind: "text",
          text: "A plain grid of triggers, and a viewer with zoom, previous and next, a counter, a caption and a thumbnail strip. It decodes the photos next to the active one before a swipe reaches them, and announces each photo's caption with its position. The [full gallery](/docs/examples/full-gallery) example is this recipe written out.",
        },
      ],
    },
    {
      id: "layouts",
      title: "Gallery layouts",
      blocks: [
        {
          kind: "text",
          text: "The gallery's children are its layout. Left out, it is `OmbraGalleryGrid`: columns without gaps, each tile in its item's `frame`, in reading order. Two more install as registry items of their own, and each one is a file to edit like the recipes. A layout of your own reads the items with `useOmbraGalleryItems()` and renders an `OmbraGalleryTile` per photo, so every tile is a trigger the morph flies from.",
        },
        {
          kind: "list",
          items: [
            '**`OmbraBento`** (`ombra-bento`): one large photo and up to four around it. Past `max` tiles, the last one dims its photo under a "+N" count and opens the first photo without a tile. While the viewer is open on a hidden photo, that tile takes it, so the close lands on the tile, and it shows the first hidden photo again once closed.',
            '**`OmbraMosaic`** (`ombra-mosaic`): justified rows of equal height that fill the width, in reading order. `--ombra-row-height` sets the target height. Set `max` for a "+N" tile like the bento\'s.',
          ],
        },
      ],
    },
    {
      id: "masonry",
      title: "Masonry layout",
      blocks: [
        {
          kind: "text",
          text: "The default grid is a masonry: each photo goes to the shortest column, so the tiles read in item order from the top, and Tab and the slides follow that order. Each tile takes its item's `frame`, so set each item's `frame` to `${width} / ${height}` of its photo, and every photo shows uncropped. `MasonryRecipe` in the file above does this, and the demo shows it under the cropped grid.",
        },
        {
          kind: "text",
          text: "**Breaking change:** this replaces the `ombra-masonry` registry item and its `OmbraMasonry` layout, which are retired. If you installed it, delete `components/ombra/ombra-masonry.tsx`, remove the `OmbraMasonry` import and `<OmbraMasonry />` from your `OmbraGallery`, and give each item with a `width` and `height` a `frame` of `${width} / ${height}`; keep the `frame` of items without them. If your copy of `ombra-gallery.tsx` predates the masonry grid, update the `ombra-gallery` item too.",
        },
      ],
    },
    {
      id: "album",
      title: "OmbraAlbum",
      blocks: [
        {
          kind: "text",
          text: "One cover that opens the whole album, a header with the title and every control, `<picture>` media, and no zoom or thumbnail strip. The [album](/docs/examples/album) example is this recipe written out.",
        },
      ],
    },
    {
      id: "copy-or-compose",
      title: "Copy a recipe or compose the parts",
      blocks: [
        {
          kind: "list",
          items: [
            "**Use a recipe as it is** when its layout is the one you want. Pass your photos, and the `OmbraRoot` props (`morph`, `open`, `activeId` and their callbacks) when you need them.",
            "**Edit the recipe file** when you want the same lightbox with changes: other icons, a control in another place, no thumbnail strip. The file is yours, and an edit there is the same JSX change as in [Changes in JSX](/docs/examples/jsx-changes).",
            "**Compose the parts** when the layout differs from both, or when you want the pieces in your own components from the start. Begin from the [minimal lightbox](/docs/examples/minimal) and add parts.",
          ],
        },
        {
          kind: "text",
          text: "A recipe takes no layout props beyond a few switches, such as the gallery's `thumbnails`. If you want a new prop, edit the JSX instead.",
        },
      ],
    },
  ],
};

/**
 * Every public part, from the same data `pnpm typecheck` compares with the registry source,
 * so the tables cannot drift from the types.
 */
export const apiReference: Guide = {
  slug: "api",
  title: "API reference",
  description:
    "Every public part: its props with type, default and required, the element it renders, its data-slot, data attributes and CSS variables.",
  sections: apiGroups.map((group) => ({
    id: group.id,
    title: group.title,
    blocks: [
      { kind: "text", text: group.intro },
      ...group.parts.map((part): GuideBlock => ({ kind: "api", part })),
    ],
  })),
};

const examples: readonly Guide[] = [
  ...[minimal, fullGallery, album, jsxChanges, controlled, video].map(withInstall),
  ...scenarioExamples,
  ...productExamples,
];

function exampleItem(name: string): string {
  const guide = examples.find((entry) => entry.slug === `${EXAMPLES}${name}`);

  if (!guide) throw new Error(`example-catalog.ts lists ${name}, which has no guide.`);

  return `[${guide.title}](${guidePath(guide)}): ${guide.description}`;
}

/** The page at `/docs/examples`. It draws a card for each; the Markdown lists them. */
export const examplesIndex: Guide = {
  slug: "examples",
  title: "Examples",
  description:
    "Working galleries with their source. Pick the one closest to your page and install it with one command.",
  sections: exampleGroups.map((group) => ({
    id: group.id,
    title: group.title,
    blocks: [{ kind: "list", items: group.examples.map(exampleItem) }],
  })),
};

const guides: readonly Guide[] = [
  introduction,
  installation,
  quickStart,
  svelte,
  vue,
  solid,
  webComponents,
  upgrading,
  changelog,
  anatomy,
  apiReference,
  examplesIndex,
  ...examples,
  recipes,
  plannedExamples,
  playground,
  stateAndLifecycle,
  images,
  largeGalleries,
  styling,
  behaviour,
  troubleshooting,
];

export function guideBySlug(slug: string): Guide | undefined {
  return guides.find((guide) => guide.slug === slug);
}

/** The names under `/docs/examples`, such as `minimal`. */
export function exampleNames(): readonly string[] {
  return guides.flatMap((guide) =>
    guide.slug.startsWith(EXAMPLES) ? [guide.slug.slice(EXAMPLES.length)] : [],
  );
}

export function exampleGuide(name: string): Guide | undefined {
  return guideBySlug(`${EXAMPLES}${name}`);
}

export function guidePath(guide: Guide): string {
  return `/docs/${guide.slug}`;
}

export function guideMarkdownPath(guide: Guide): string {
  return `/docs/${guide.slug}.md`;
}

export type FileBlock = Extract<GuideBlock, { kind: "file" }>;

/**
 * A guide's Source section, split for its demo: the files the demo's Code view shows, and the
 * notes about them. The page shows both with the demo instead of under a heading of their own,
 * so the files appear once. The Markdown, which has no demo, keeps the section.
 */
export function demoSource(
  guide: Guide,
): { files: readonly FileBlock[]; notes: readonly GuideBlock[] } | undefined {
  const source = guide.sections.find((section) => section.id === "source");
  const files = source?.blocks.flatMap((block) => (block.kind === "file" ? [block] : [])) ?? [];

  if (!source || files.length === 0) return undefined;

  return { files, notes: source.blocks.filter((block) => block.kind !== "file") };
}

const sources = new Map<string, string>();

/** A file under `apps/docs/examples`, or a path from there, read once per server. */
export function exampleSource(file: string): string {
  const cached = sources.get(file);

  if (cached !== undefined) return cached;

  const source = readFileSync(join(process.cwd(), "examples", file), "utf8").trim();

  sources.set(file, source);

  return source;
}

/** The first and last line, from 0, that a walkthrough step marks in its file. */
export function walkLines(file: string, step: WalkStep) {
  const lines = exampleSource(file).split("\n");
  const first = lines.findIndex((line) => line.includes(step.from));
  const last = lines.findIndex((line, index) => index >= first && line.includes(step.to));

  if (first < 0 || last < 0) throw new Error(`${file} has no lines for the step "${step.title}".`);

  return { first, last };
}

/** The page links within the site; the Markdown is read elsewhere, so its links carry the origin. */
function absoluteLinks(text: string): string {
  return text.replaceAll("](/", `](${DOCS_ORIGIN}/`);
}

function blockMarkdown(block: GuideBlock): string {
  switch (block.kind) {
    case "text":
      return absoluteLinks(block.text);
    case "list":
      return block.items.map((item) => `- ${absoluteLinks(item)}`).join("\n");
    case "tree":
      return `\`\`\`text\n${block.text}\n\`\`\``;
    case "file": {
      const lang = extname(block.file).slice(1);

      return `\`${block.title ?? block.file}\`:\n\n\`\`\`${lang}\n${exampleSource(block.file)}\n\`\`\``;
    }

    case "install": {
      const command = block.layer
        ? layerInstallCommands(block.layer, block.item).find((entry) => entry.manager === "npm")
            ?.command
        : installCommand(block.item);

      return `\`\`\`bash\n${command}\n\`\`\``;
    }

    case "prompt":
      return block.prompt.variants
        .map(
          (variant) =>
            `${block.prompt.title}${block.prompt.variants.length > 1 ? ` (${variant.framework})` : ""}:\n\n\`\`\`text\n${variant.text}\n\`\`\``,
        )
        .join("\n\n");

    case "walk":
      return [
        `\`${block.title}\`:\n\n\`\`\`${extname(block.file).slice(1)}\n${exampleSource(block.file)}\n\`\`\``,
        block.steps.map((step) => `- **${step.title}**: ${absoluteLinks(step.text)}`).join("\n"),
      ].join("\n\n");

    case "api":
      return partMarkdown(block.part);

    case "code":
      return `\`${block.title}\`:\n\n\`\`\`${block.lang}\n${block.text}\n\`\`\``;
  }
}

export function markdownResponse(markdown: string | undefined): Response {
  if (markdown === undefined) return new Response("Not found", { status: 404 });

  return new Response(markdown, { headers: { "content-type": "text/markdown; charset=utf-8" } });
}

export function guideMarkdown(guide: Guide): string {
  const sections = guide.sections.map(
    (section) => `## ${section.title}\n\n${section.blocks.map(blockMarkdown).join("\n\n")}`,
  );

  return `# ${guide.title}

${guide.description}

${sections.join("\n\n")}

Docs: ${DOCS_ORIGIN}${guidePath(guide)}
`;
}
