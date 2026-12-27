/**
 * How the examples are grouped, what each one is good for, and the picture its card draws. Only
 * data: `guides.ts` and `navigation.ts` both build from it.
 */

export type ExampleGroup = { id: string; title: string; examples: readonly string[] };

/** The sidebar's groups, and the sections of the examples index. Every example is in one. */
export const exampleGroups: readonly ExampleGroup[] = [
  {
    id: "basics",
    title: "Basics",
    examples: ["minimal", "full-gallery", "single-image", "album", "video"],
  },
  {
    id: "layouts-and-controls",
    title: "Layouts and controls",
    examples: [
      "cropped-thumbnails",
      "bento-and-mosaic",
      "thumbnails-and-captions",
      "custom-chrome",
      "jsx-changes",
      "reduced-motion",
    ],
  },
  {
    id: "open-from-anywhere",
    title: "Open from anywhere",
    examples: ["view-all-photos", "outside-controls", "controlled", "modal-routes"],
  },
  {
    id: "growing-galleries",
    title: "Galleries that grow",
    examples: ["load-more", "endless-feed", "live-feed", "virtualized-feed", "message-galleries"],
  },
  {
    id: "product-scenarios",
    title: "Whole pages",
    examples: ["product-gallery", "chat-attachments", "article", "listing", "social-feed"],
  },
];

/** The answers to "What are you building?", each with the examples that fit it, closest first. */
export const exampleUses = [
  {
    id: "shop",
    label: "A shop",
    examples: [
      "product-gallery",
      "cropped-thumbnails",
      "video",
      "view-all-photos",
      "thumbnails-and-captions",
    ],
  },
  {
    id: "listing",
    label: "A listing",
    examples: ["listing", "view-all-photos", "bento-and-mosaic", "full-gallery"],
  },
  {
    id: "article",
    label: "An article",
    examples: ["article", "single-image", "album", "thumbnails-and-captions"],
  },
  {
    id: "chat",
    label: "A chat",
    examples: ["chat-attachments", "message-galleries", "live-feed"],
  },
  {
    id: "feed",
    label: "A feed",
    examples: ["social-feed", "endless-feed", "load-more", "live-feed", "virtualized-feed"],
  },
  {
    id: "portfolio",
    label: "A portfolio",
    examples: ["bento-and-mosaic", "album", "modal-routes", "custom-chrome", "video"],
  },
] as const;

/** Shown first when nothing is picked: the examples that look least alike. */
const FEATURED = [
  "product-gallery",
  "social-feed",
  "article",
  "chat-attachments",
  "listing",
  "bento-and-mosaic",
  "album",
  "video",
];

/** Every example, the featured ones first. */
export const examplesInOrder: readonly string[] = [
  ...new Set([...FEATURED, ...exampleGroups.flatMap((group) => group.examples)]),
];

export type CoverKind =
  | "article"
  | "bento"
  | "button"
  | "chat"
  | "columns"
  | "dense"
  | "fade"
  | "grid"
  | "listing"
  | "post"
  | "product"
  | "route"
  | "single"
  | "stack"
  | "video"
  | "viewer"
  | "viewer-bar"
  | "viewer-strip";

/** A small drawing of the example's layout, and the photos in it, as file numbers. */
export type Cover = { kind: CoverKind; photos: readonly string[] };

const covers = new Map<string, Cover>([
  ["minimal", { kind: "viewer", photos: ["05"] }],
  ["full-gallery", { kind: "viewer-strip", photos: ["08", "02", "03", "05", "09"] }],
  ["single-image", { kind: "single", photos: ["02"] }],
  ["album", { kind: "stack", photos: ["11", "10", "08"] }],
  ["video", { kind: "video", photos: ["09"] }],
  ["cropped-thumbnails", { kind: "grid", photos: ["01", "02", "03", "06", "05", "12"] }],
  ["bento-and-mosaic", { kind: "bento", photos: ["04", "01", "05", "07", "03"] }],
  ["thumbnails-and-captions", { kind: "viewer-strip", photos: ["04", "07", "10", "11", "12"] }],
  ["custom-chrome", { kind: "viewer-bar", photos: ["07"] }],
  ["jsx-changes", { kind: "viewer-bar", photos: ["03"] }],
  ["reduced-motion", { kind: "fade", photos: ["10", "12"] }],
  ["view-all-photos", { kind: "button", photos: ["12", "04", "09"] }],
  ["outside-controls", { kind: "viewer-bar", photos: ["11"] }],
  ["controlled", { kind: "viewer", photos: ["02"] }],
  ["modal-routes", { kind: "route", photos: ["10"] }],
  ["load-more", { kind: "button", photos: ["03", "05", "07"] }],
  ["endless-feed", { kind: "columns", photos: ["06", "08", "11", "01", "04", "02"] }],
  ["live-feed", { kind: "columns", photos: ["09", "01", "12", "03", "06", "10"] }],
  ["virtualized-feed", { kind: "dense", photos: ["01", "02", "03", "04", "05", "06"] }],
  ["message-galleries", { kind: "chat", photos: ["02", "04", "08"] }],
  ["product-gallery", { kind: "product", photos: ["11", "05", "09", "12"] }],
  ["chat-attachments", { kind: "chat", photos: ["10", "05", "01"] }],
  ["article", { kind: "article", photos: ["08", "03"] }],
  ["listing", { kind: "listing", photos: ["12", "11", "09", "04"] }],
  ["social-feed", { kind: "post", photos: ["07", "04", "06"] }],
]);

export function exampleCover(name: string): Cover {
  const cover = covers.get(name);

  if (!cover) throw new Error(`The example ${name} has no cover in example-catalog.ts.`);

  return cover;
}
