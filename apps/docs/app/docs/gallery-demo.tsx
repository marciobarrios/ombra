import { OmbraBento } from "../../../../registry/ombra/ombra-bento";
import { OmbraGallery } from "../../../../registry/ombra/ombra-gallery";
import { OmbraMasonry } from "../../../../registry/ombra/ombra-masonry";
import { OmbraMosaic } from "../../../../registry/ombra/ombra-mosaic";
import { itemCss } from "../../lib/styling-behaviour";
import { PhotoCredit } from "../photo-credit";
import { ThemeStyle } from "./theme-style";
import { photos } from "../spike/photos";

const demos = {
  ombra: { intro: "The gallery recipe, opened from these four photos.", count: 4 },
  "ombra-bento": {
    intro: "The gallery recipe in the bento layout: eight photos in five tiles.",
    count: 8,
  },
  "ombra-mosaic": {
    intro: "The gallery recipe in the mosaic layout, opened from these ten photos.",
    count: 10,
  },
  "ombra-masonry": {
    intro: "The gallery recipe in the masonry layout, opened from these ten photos.",
    count: 10,
  },
  "ombra-theme-glass": {
    intro: "The gallery recipe with the glass theme's CSS on this page. Open a photo to see it.",
    count: 6,
  },
  "ombra-theme-paper": {
    intro: "The gallery recipe with the paper theme's CSS on this page. Open a photo to see it.",
    count: 6,
  },
} as const;

export type GalleryDemoItem = keyof typeof demos;

export function hasGalleryDemo(item: string): item is GalleryDemoItem {
  return item in demos;
}

export function GalleryDemo({ item = "ombra" }: { item?: GalleryDemoItem }) {
  const { intro, count } = demos[item];

  return (
    <section aria-labelledby="gallery" className="mt-14">
      <h2 id="gallery" className="font-display scroll-mt-8 text-2xl">
        Gallery
      </h2>
      <p className="mt-2 text-sm leading-6 text-foreground/70">{intro}</p>
      {/* A theme page applies the theme as `shadcn add` would, while the page is open. */}
      {item.startsWith("ombra-theme-") ? <ThemeStyle theme={item} css={itemCss(item)} /> : null}
      <div className="mt-6">
        <OmbraGallery items={photos.slice(0, count)}>
          {item === "ombra-bento" ? (
            <OmbraBento />
          ) : item === "ombra-mosaic" ? (
            <OmbraMosaic />
          ) : item === "ombra-masonry" ? (
            <OmbraMasonry />
          ) : null}
        </OmbraGallery>
      </div>
      <PhotoCredit />
    </section>
  );
}
