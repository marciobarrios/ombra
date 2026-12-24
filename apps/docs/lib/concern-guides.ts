import type { Guide } from "./guides";
import { coreDependency } from "./install";

/**
 * Guides for one concern each: state and lifecycle, images, large galleries, and
 * troubleshooting. Each page
 * documents only shipped behaviour; what waits on a feature links to its issue.
 */

export const stateAndLifecycle: Guide = {
  slug: "state",
  title: "State and lifecycle",
  description:
    "Who holds the open state and the active photo, how the viewer asks to change them, how it opens from code, and where focus goes.",
  sections: [
    {
      id: "uncontrolled",
      title: "Uncontrolled by default",
      blocks: [
        {
          kind: "text",
          text: "Left alone, `OmbraRoot` holds both values itself: whether the viewer is open, and which item it shows. `defaultOpen` and `defaultActiveId` set where they start. `onOpenChange` and `onActiveIdChange` still report every change, so a page can follow along without owning anything.",
        },
        {
          kind: "text",
          text: "`OmbraGallery` and `OmbraAlbum` take the same props and pass them to their root.",
        },
      ],
    },
    {
      id: "controlled",
      title: "Controlled",
      blocks: [
        {
          kind: "text",
          text: "Pass `open`, `activeId` or both to hold them in your own state. Each one is controlled on its own: a page can own the active item and leave open and close to the viewer.",
        },
        {
          kind: "list",
          items: [
            "**The viewer asks, the parent decides.** A trigger press, a swipe, an arrow key or a close calls `onOpenChange` or `onActiveIdChange`. Nothing changes until the prop does. Ignore a request to refuse it.",
            "**A parent may answer late.** A request made from a trigger is kept for about a second, so a parent that writes the active item to the URL and reads it back still opens the viewer. A swipe waits as long: the track stays on the new photo until the parent answers. Silence past that is a refusal, and the track glides back.",
            "**Refusing the item refuses the open.** With `activeId` controlled and `open` not, pressing a trigger first asks for its item. The viewer opens only once the parent selects that item, so it never shows a photo the parent declined.",
            "**A closing viewer already counts as closed.** `onOpenChange(false)` fires when the close starts, and `open` should turn false then. The viewer stays mounted until its close lands.",
          ],
        },
        {
          kind: "text",
          text: "Write the two values as one piece of state with a reducer, as the [controlled state](/docs/examples/controlled) example does. The viewer's requests become events, and buttons of your own add more.",
        },
      ],
    },
    {
      id: "programmatic-open",
      title: "Opening from code",
      blocks: [
        {
          kind: "text",
          text: "Control `open` and set it to true, with `activeId` naming the item to open on. A button outside the lightbox can do it in one event, as [open from another element](/docs/examples/view-all-photos) and [outside controls](/docs/examples/outside-controls) show.",
        },
        {
          kind: "list",
          items: [
            "**The item needs a trigger on the page.** The viewer opens from that item's `OmbraTrigger`, and its focus returns there. While no trigger for the item is mounted, the open waits, and it starts on the first render that has one.",
            "**A trigger without an image fades.** A text button wrapped in `OmbraTrigger` opens the viewer with a fade, because there is no thumbnail to fly from. So does a thumbnail mostly cut off by a scroll container.",
            "**`defaultOpen`** opens the viewer once, on `defaultActiveId` or the first item, as soon as the items have registered.",
          ],
        },
      ],
    },
    {
      id: "history",
      title: "Back button and deep links",
      blocks: [
        {
          kind: "text",
          text: 'Render `<OmbraHistory param="photo" />` inside `OmbraRoot`, or inside `OmbraGallery` next to its layout, such as `<OmbraGalleryGrid />`. It works with the Next.js App Router and with no router.',
        },
        {
          kind: "list",
          items: [
            "**Back closes the viewer.** Opening adds one history entry. Back closes the viewer with its morph and returns focus to the trigger, and Forward opens it again.",
            "**The URL names the photo.** With `param`, the entry's URL carries the active item, such as `?photo=harbour`. Moving to another photo replaces the entry, so the history does not fill up with photos. Without `param`, the URL stays the same.",
            "**A shared link opens on its photo.** A page loaded with the parameter opens the viewer on that item once the items have registered, and closing it removes the parameter. Browsers skip a history entry a page adds before anyone has interacted with it, so this viewer has no entry of its own: Back leaves the page, as it would from any other. An ID that matches no item reads as closed.",
            "**One parameter per gallery.** Two galleries on one page each need their own `param`.",
            "**Link previews ignore the parameter.** A per-photo preview image needs a real URL per photo, such as the [Next.js modal routes](/docs/examples/modal-routes) example has.",
          ],
        },
      ],
    },
    {
      id: "phases",
      title: "Phases",
      blocks: [
        {
          kind: "text",
          text: "The viewer moves through four phases: `closed`, `opening`, `open` and `closing`. A close during an opening, or a press on a trigger during a close, turns the morph around from the frame on screen, so a phase can go back as well as forward.",
        },
        {
          kind: "list",
          items: [
            "`useOmbraState()` returns `open`, `phase`, `activeId`, `index` and `itemIds`. `open` is true while the viewer is mounted: opening, open or closing. Use it for titles, captions and announcements you render around the parts.",
            "`data-phase` on `OmbraContent` reports the same phase for CSS: `[data-phase=closing] .caption { opacity: 0 }`.",
            "With no viewer mounted, such as a root with triggers and no `OmbraPortal`, the phases still advance at once, so the state stays truthful.",
          ],
        },
      ],
    },
    {
      id: "items",
      title: "Items and registration",
      blocks: [
        {
          kind: "text",
          text: "`itemIds` is the collection, in navigation order. The slides mount only with the viewer, so a closed viewer learns from `itemIds` what it can open on. Each `OmbraTrigger`, `OmbraSlide` and `OmbraThumbnail` names its item with `itemId`. [Anatomy](/docs/anatomy#item-ids) covers why the IDs are strings, not indices.",
        },
        {
          kind: "list",
          items: [
            "**Changing the collection.** Add, remove or reorder `itemIds` while the viewer is open. The open photo stays open wherever it moves.",
            "**Removing the open photo.** The viewer moves to its neighbour and reports it through `onActiveIdChange`. A controlled parent can pick another item in the same update instead.",
            "**Emptying the collection.** The viewer closes.",
            "**An unknown ID.** A trigger, `activeId` or `defaultActiveId` that names no item in `itemIds` does nothing, and logs a warning in development.",
            "**A duplicate ID.** The first one counts, and a warning names it in development.",
          ],
        },
      ],
    },
    {
      id: "focus",
      title: "Focus",
      blocks: [
        {
          kind: "list",
          items: [
            "**On open**, focus goes to the first enabled `OmbraClose`, without scrolling the page. With no enabled close button, it goes to the dialog itself. Pass `initialFocus` to `OmbraContent` to choose another element.",
            "**On close**, focus returns to the trigger of the photo on screen, even after navigating, not the one that was pressed. With that trigger gone, it goes to the nearest trigger still rendered. Pass `finalFocus` to `OmbraContent` to choose another element.",
            "**The active trigger** carries `aria-expanded` while the viewer is open, and it follows navigation.",
          ],
        },
      ],
    },
  ],
};

export const images: Guide = {
  slug: "images",
  title: "Images",
  description:
    "What the thumbnail and the full-size photo need, how sharper files load, and what happens while a photo is loading or fails.",
  sections: [
    {
      id: "two-images",
      title: "Two images per photo",
      blocks: [
        {
          kind: "text",
          text: "Each photo appears twice: a thumbnail inside its `OmbraTrigger` on the page, and the full-size media inside `OmbraMedia` in a slide. The morph flies from the one to the other, so the two need to show the same picture at the same aspect ratio.",
        },
        {
          kind: "list",
          items: [
            "**The thumbnail** is the first `<img>` inside the trigger, or the element you pass as `mediaRef`. Give it a size in CSS and `object-fit: cover`. [What the trigger image needs](/docs/behaviour#trigger-image) lists the rest.",
            "**The full-size media** is any image renderer inside `OmbraMedia`: a native `<img>`, a `<picture>`, or Next.js `Image`. The first `<img>` inside is the one Ombra watches.",
          ],
        },
      ],
    },
    {
      id: "sizes",
      title: "Width and height",
      blocks: [
        {
          kind: "text",
          text: "Give `OmbraMedia` the photo's intrinsic `width` and `height`. Any unit works if the two share the photo's ratio. They do three jobs:",
        },
        {
          kind: "list",
          items: [
            "They reserve the media's box before the file loads, so the open morph has somewhere to land.",
            "They set the crop the morph starts from, as `object-fit: cover` would crop the photo into the thumbnail's box.",
            "Zoom stops where the media shows at this `width`, its natural size, unless `OmbraZoom` has a `maxScale`.",
          ],
        },
        {
          kind: "text",
          text: "Without them, the media takes the size of its trigger's thumbnail, which is already loaded on the page, so the open still morphs from it. Once the full image loads, its natural size takes over; when its ratio matches the thumbnail's, the box does not move. With no loaded thumbnail either, the media stays transparent until the image loads, so it never paints at a guessed size and jumps. Serve thumbnails at the photo's own ratio: a thumbnail file cropped to another shape morphs to that shape, and the box changes once the image loads.",
        },
      ],
    },
    {
      id: "slide-image",
      title: "The slide's image",
      blocks: [
        {
          kind: "list",
          items: [
            '**`alt=""` on the image, `aria-label` on the slide.** The slide is what assistive technology announces, so the name is read once.',
            "**`draggable={false}`.** A mouse drag on the photo is a swipe or a pull, not the browser's image drag.",
            '**`srcset` with `sizes="100vw"`.** The browser picks a file for the fitted photo. The first zoom past the fitted size raises `sizes` to the magnified width, so the browser fetches a sharper file.',
            "**A `<picture>` with `<source>` elements** works the same way; the album recipe uses one.",
          ],
        },
      ],
    },
    {
      id: "loading",
      title: "Loading and decoding",
      blocks: [
        {
          kind: "text",
          text: "The active slide and the three on each side of it mount as the viewer opens, and the browser starts loading their images then. `mountReach` on `OmbraSlides` changes how many. The morph covers the wait:",
        },
        {
          kind: "list",
          items: [
            "The open morph flies the thumbnail, which has already loaded. Once it lands, the image under it shows the thumbnail's decoded file until its own has decoded, so the photo never flashes blank.",
            "A slide a swipe reaches while its image is still loading does the same: the decoded thumbnail first, then the full-size file.",
            "`OmbraGallery` decodes the full-size files itself: the active photo first, then one on each side. On a connection that asks to save data, or a 2G one, it decodes only the active photo.",
          ],
        },
        {
          kind: "text",
          text: "Slides further away are not rendered until the viewer nears them. [Large galleries](/docs/large-galleries) covers thousands of photos.",
        },
      ],
    },
    {
      id: "errors",
      title: "Failed images",
      blocks: [
        {
          kind: "text",
          text: "`OmbraMedia` sets `data-status` to `loading`, `loaded` or `error` from the first `<img>` inside it. A failed image keeps its box and the viewer stays usable, so style a fallback on `[data-status=error]`: a pattern, an icon, or a message in your own words.",
        },
      ],
    },
    {
      id: "nextjs-image",
      title: "Next.js Image",
      blocks: [
        {
          kind: "text",
          text: "`next/image` renders an `<img>`, so it works as a trigger's thumbnail and inside `OmbraMedia`. Pass the photo's `width` and `height` to both `Image` and `OmbraMedia`, and `sizes=\"100vw\"` on the slide's. A recipe with blur placeholders is planned in [MAR-216](https://linear.app/marciobarrios/issue/MAR-216).",
        },
      ],
    },
    {
      id: "video",
      title: "Video",
      blocks: [
        {
          kind: "text",
          text: "A slide can hold a video over a poster image with `OmbraVideo`. The poster is what the morph flies. The [video](/docs/examples/video) example mixes photos and videos in one gallery.",
        },
      ],
    },
  ],
};

export const largeGalleries: Guide = {
  slug: "large-galleries",
  title: "Large galleries",
  description:
    "How the viewer holds thousands of photos, how many fit in one track, and when to leave the thumbnail strip out.",
  sections: [
    {
      id: "slides",
      title: "Render slides from IDs",
      blocks: [
        {
          kind: "text",
          text: "The track renders only the slides near the active one, and holds the rest of its length with spacers. A gallery of 5,000 photos opens on its first photo with five slide elements. For thousands of photos:",
        },
        {
          kind: "list",
          items: [
            "**Pass `OmbraSlides` a function,** `(index, itemId) => <OmbraSlide>`. The track calls it only for the slides near view, so the collection is never mapped to elements. The [endless feed](/docs/examples/endless-feed) example does this.",
            "**Virtualize the grid on the page.** The viewer does not limit how many triggers you render. The [virtualized feed](/docs/examples/virtualized-feed) example shows how.",
            "**Compose the parts.** `OmbraGallery` renders a trigger for every photo, and `OmbraAlbum` keeps every slide mounted, so both suit smaller collections.",
            "**Jump by changing the active item,** with `activeId` or a control of the viewer. Far slides have no element to snap to, so a long `scrollTo` of your own on the track returns to the slides near the active one.",
          ],
        },
      ],
    },
    {
      id: "limits",
      title: "How many photos fit",
      blocks: [
        {
          kind: "text",
          text: "With the default slide width and gap, 5,000 photos fit in one track on every screen up to 3,840 px wide, in every browser measured. The limit is how far a browser can scroll the track, in CSS pixels:",
        },
        {
          kind: "list",
          items: [
            "**WebKit** (27.2): 16.7 million px. It lays out a track up to 33.5 million px wide, but does not scroll past the first half.",
            "**Firefox** (157): 17.9 million px, the widest track it lays out.",
            "**Chromium** (156): 33.5 million px, the widest track it lays out.",
          ],
        },
        {
          kind: "text",
          text: "Each photo takes 86% of the track's width plus the gap, so a wider viewer or a wider gap fits fewer. Divide 16.7 million by that to get your limit. With the default gap of 16 px:",
        },
        {
          kind: "list",
          items: [
            "**390 px wide,** a phone: about 47,000 photos.",
            "**1,440 px wide,** a laptop: about 13,000 photos.",
            "**2,560 px wide:** about 7,500 photos.",
            "**3,840 px wide:** about 5,000 photos.",
          ],
        },
        {
          kind: "text",
          text: "Past the limit the viewer still opens, but the last photos cannot be reached: with 15,000 photos in a 1,440 px viewer, End stops at photo 13,375 in WebKit. In Firefox and Chromium the counter can also name a photo that is off screen. For a longer collection, give `OmbraRoot` a part of it at a time and change `itemIds` as the viewer moves. Photos added or removed around the one on screen do not move it.",
        },
        {
          kind: "text",
          text: "Measured in December 2026 with Playwright's desktop builds of the three engines. Its WebKit is not Safari itself, so leave some room below the limit.",
        },
      ],
    },
    {
      id: "widths-and-gap",
      title: "Slide width and gap",
      blocks: [
        {
          kind: "text",
          text: "A spacer's length is counted from one slide's width and the track's gap, so every slide has to take the same space:",
        },
        {
          kind: "list",
          items: [
            "**Keep every slide at its default width,** 86% of the track. With mixed widths the track changes length as it moves. With narrower slides, at any gallery size, the first and last photos cannot reach the centre: at 40%, End stops one photo early. To show a photo smaller, size the content inside the slide.",
            "**Space slides with `gap` on `OmbraSlides`,** such as `gap-16`, in any unit but a percentage. The track reads a percentage as pixels, and does not count margins on the slides, so the spacers come out short.",
            "**Keep the gap at 1rem or more.** Below that the first and last photos rest off centre by the difference: 16 px with `gap-0`.",
          ],
        },
      ],
    },
    {
      id: "thumbnail-strip",
      title: "Thumbnail strip",
      blocks: [
        {
          kind: "text",
          text: "Leave `OmbraThumbnails` out of galleries of more than about 1,000 photos, or pass `thumbnails={false}` to `OmbraGallery`. The strip keeps a button for every photo, and each button renders again on every change of photo. Give each `OmbraThumbnail` an `aria-label`, and no `aria-labelledby`, so the strip mounts only the images near its view and the active one. Without that, it mounts them all.",
        },
        {
          kind: "text",
          text: "Time from pressing next to the next frame, with reduced motion on, in Chromium slowed down 6 times to stand in for a slow phone:",
        },
        {
          kind: "list",
          items: [
            "**No strip,** 5,000 photos: 28 ms.",
            "**Strip of 500:** 47 ms.",
            "**Strip of 1,000:** 72 ms.",
            "**Strip of 5,000:** 233 ms, and the viewer takes about five times as long to open.",
          ],
        },
        {
          kind: "text",
          text: "`OmbraCounter` still shows where the viewer is in a long collection, and a strip that long is hard to aim at.",
        },
      ],
    },
  ],
};

export const troubleshooting: Guide = {
  slug: "troubleshooting",
  title: "Troubleshooting",
  description:
    "Fixes for the problems people hit most: imports that fail, styles that are missing, warnings in the console, a viewer that will not open or fades instead of morphing, and server rendering.",
  sections: [
    {
      id: "install",
      title: "Install and imports",
      blocks: [
        {
          kind: "list",
          items: [
            "**`shadcn add` asks for `components.json`.** Run `npx shadcn init` once in the project, then add the item again.",
            "**`@/components/ombra/…` cannot be found.** The examples import through shadcn's default `@/` alias. If your project names its alias differently, change the imports in your own files. The Ombra files import each other by relative path, so keep them together in one directory.",
            `**\`cn\`, \`@base-ui/react\` or \`@useombra/core\` cannot be found in a monorepo.** In shadcn's monorepo setup, \`shadcn add\` writes Ombra's files into your app but adds their packages to the shared \`ui\` package, and pnpm keeps them out of the app's reach. Add them to the app: \`pnpm add --filter web @base-ui/react "${coreDependency}" cn\`, with your app's name in place of \`web\`. Do the same for an example's own package, such as \`@tanstack/react-virtual\` for the virtualized feed.`,
            "**A type error in a copied file.** The registry typechecks with TypeScript 5, 6 and 7, without `@types/node`. Check that your project uses React 19 types, and [open an issue](https://github.com/marciobarrios/ombra/issues) with the error if it persists.",
            "**Taking a newer version.** Each file's last line names the release it came from. Review a newer one with `--diff`, then run the add command with `--overwrite` and review the diff in version control, where your own edits show up too. The [upgrade guide](/docs/upgrading) has the steps.",
          ],
        },
      ],
    },
    {
      id: "styles",
      title: "Missing styles",
      blocks: [
        {
          kind: "list",
          items: [
            '**The parts render unstyled.** Tailwind generates only the classes it finds in the files it scans. It scans your project by default, but not a folder outside it, such as a package in a monorepo. Add that folder to your global CSS: `@source "../packages/ui/components/ombra";`.',
            "**The pulled viewer does not shrink, or the controls never hide.** Those rules live in your global CSS, not in classes. `shadcn add` writes them into the stylesheet that `components.json` names under `tailwind.css`. If that file is not the one your app loads, copy the rules from [Global CSS](/docs/styling#global-css).",
            '**The sheet does not scale while pulled.** The rule targets `[data-slot="ombra-sheet"]`. Wrap the content\'s children in an element with that attribute.',
            "**The viewer's colours do not match the page.** The viewer takes `--color-background` and `--color-foreground`. Set `--ombra-surface` and `--ombra-ink` to give it others; see [Light and dark themes](/docs/styling#themes).",
          ],
        },
      ],
    },
    {
      id: "errors",
      title: "Errors and warnings",
      blocks: [
        {
          kind: "text",
          text: "Ombra throws when a part is rendered where it cannot work, and warns in development when an ID does not match:",
        },
        {
          kind: "list",
          items: [
            "**`Ombra parts must be rendered inside <OmbraRoot>.`** A trigger, the portal or a control sits outside the root. Move it inside, or move the root up the tree.",
            "**`<OmbraMedia> must be rendered inside <OmbraSlide>.`** The same holds for `OmbraZoom` and `OmbraVideo`: each one belongs to the slide around it.",
            "**`a gallery layout must render inside OmbraGallery.`** `OmbraBento`, `OmbraMosaic` and `OmbraGalleryGrid` read the gallery's items. Render them as its children.",
            '**`nothing is registered as "…", so it cannot open.`** A trigger names an item missing from `itemIds`. Check that both use the same ID.',
            '**`activeId "…" matches no registered item.`** The same, for `activeId` or `defaultActiveId`. The viewer shows the first item instead.',
            '**`more than one item is registered as "…".`** Two items share an ID. Give each a unique, stable one, such as its database ID.',
            "**`more than one <OmbraSlides> is mounted in one root.`** Render one track per root. A second gallery needs a root of its own.",
          ],
        },
      ],
    },
    {
      id: "opening",
      title: "Opening and closing",
      blocks: [
        {
          kind: "list",
          items: [
            "**A trigger press does nothing.** With `open` controlled, the parent has to set it from `onOpenChange`. With `activeId` controlled, the parent has to accept the item from `onActiveIdChange` first. See [Controlled](/docs/state#controlled).",
            "**Opening from code does nothing.** The viewer opens only on an item whose `OmbraTrigger` is on the page, and waits until one is. See [Opening from code](/docs/state#programmatic-open).",
            '**The viewer fades instead of morphing.** The trigger of the photo on screen is gone, cut off by a scroll container, or has no image inside it. Reduced motion and the `fade` engine fade too, and so does a device whose first morphs dropped frames, until the page reloads (set `morphFallback="off"` to keep the morph). See [What the trigger image needs](/docs/behaviour#trigger-image).',
            "**The morph starts from the wrong crop.** The thumbnail uses a fit other than `object-fit: cover`, or a file cropped to another ratio than the `width` and `height` given to `OmbraMedia`.",
            "**The morph starts or lands in the wrong place.** An ancestor of the thumbnail is transformed or animating, or clips it with `overflow: hidden`. Round the image itself rather than a clipping wrapper.",
          ],
        },
      ],
    },
    {
      id: "server-rendering",
      title: "Server rendering",
      blocks: [
        {
          kind: "list",
          items: [
            '**Every Ombra file starts with `"use client"`,** so a Server Component can render the parts directly, as long as every prop it passes can be serialised.',
            '**Callbacks and hooks need a client component.** `onOpenChange`, `onActiveIdChange`, a `render` function and `useOmbraState()` cannot cross from the server. Put the lightbox in a file of your own that starts with `"use client"`, as every example here does.',
            "**The server renders only the triggers.** The viewer mounts on open, so a closed lightbox adds no dialog markup to the page.",
            "**Deep links** with `OmbraHistory` open after hydration: the server renders the page closed. For a server-rendered page per photo, use intercepting routes, as [Next.js modal routes](/docs/examples/modal-routes) does.",
          ],
        },
      ],
    },
  ],
};
