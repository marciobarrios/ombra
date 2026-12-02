"use client";

import { OmbraGallery, OmbraGalleryTile } from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";

import { landscapes } from "./landscapes";

function landscape(id: string): OmbraGalleryItem {
  const photo = landscapes.find((entry) => entry.id === id);

  if (!photo) throw new Error(`No landscape with the ID ${id}`);

  return { ...photo, frame: `${photo.width} / ${photo.height}` };
}

const valley = landscape("valley");
const fog = landscape("fog");
const forest = landscape("forest");
const falls = landscape("falls");

// Reading order, which is the order the viewer moves through them.
const items = [valley, fog, forest, falls];

export function Article() {
  return (
    // The whole article is the gallery's layout, so every image in it opens the same viewer.
    <OmbraGallery items={items} thumbnails={false}>
      <article className="flow-root max-w-xl text-sm leading-6">
        <h3 className="text-lg font-semibold">Three days on the valley trail</h3>
        <p className="mt-2">
          The trail starts at the last car park and follows the river for most of the first day. By
          the afternoon the spruce thins out and the summits come into view.
        </p>
        <Figure
          item={valley}
          aspect="aspect-[16/9]"
          sizes="(min-width: 640px) 36rem, 100vw"
          className="mt-4"
        />
        <p className="mt-4">
          The second morning was fog, then more fog. Under the trees it was easier to see the path
          than the sky, and the light came in sideways wherever the canopy opened.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Figure item={fog} aspect="aspect-[4/3]" sizes="(min-width: 640px) 18rem, 50vw" />
          <Figure item={forest} aspect="aspect-[4/3]" sizes="(min-width: 640px) 18rem, 50vw" />
        </div>
        <Figure
          item={falls}
          aspect="aspect-[2/3]"
          sizes="9rem"
          className="float-right mt-4 ml-4 w-28 sm:w-36"
        />
        <p className="mt-4">
          On the last day the trail drops into a gorge. A footbridge crosses it below the falls,
          close enough to feel the spray, and the climb out is the steepest part of the walk.
        </p>
        <p className="mt-4">
          We were back at the car park before dark, wet to the knees and already planning the next
          one.
        </p>
      </article>
    </OmbraGallery>
  );
}

/** A photo in the text, with its caption under it. Only the photo is a trigger. */
function Figure({
  item,
  aspect,
  sizes,
  className,
}: {
  item: OmbraGalleryItem;
  /** The crop of the photo in the text. The viewer shows all of it. */
  aspect: string;
  /** The figure's width in the text, so the thumbnail loads at that size. */
  sizes: string;
  className?: string;
}) {
  return (
    <figure className={className}>
      <OmbraGalleryTile item={item} sizes={sizes} className={`w-full ${aspect}`} />
      <figcaption className="mt-1.5 text-xs text-muted-foreground">{item.caption}</figcaption>
    </figure>
  );
}
