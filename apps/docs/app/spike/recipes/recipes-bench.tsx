"use client";

import { OmbraAlbum } from "../../../../../registry/ombra/ombra-album";
import { OmbraBento } from "../../../../../registry/ombra/ombra-bento";
import {
  OmbraGallery,
  OmbraGalleryTile,
  useOmbraGalleryItems,
} from "../../../../../registry/ombra/ombra-gallery";
import { OmbraMosaic } from "../../../../../registry/ombra/ombra-mosaic";

import { MOSAIC_MAX, album, recipeItems } from "./recipe-items";

export function RecipesBench() {
  return (
    <div className="mt-12 grid gap-12">
      <section data-testid="masonry">
        <OmbraGallery items={recipeItems.masonry} />
      </section>
      <section data-testid="squares">
        <OmbraGallery items={recipeItems.squares}>
          <SquareGrid />
        </OmbraGallery>
      </section>
      <section data-testid="bento">
        <OmbraGallery items={recipeItems.bento}>
          <OmbraBento />
        </OmbraGallery>
      </section>
      <section data-testid="mosaic">
        <OmbraGallery items={recipeItems.mosaic}>
          <OmbraMosaic max={MOSAIC_MAX} />
        </OmbraGallery>
      </section>
      <section data-testid="album" className="max-w-xl">
        <OmbraAlbum title="Coast and city" photos={album} />
      </section>
    </div>
  );
}

/** A layout of its own, as in the docs' cropped thumbnails example. */
function SquareGrid() {
  return (
    <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
      {useOmbraGalleryItems().map((item) => (
        <OmbraGalleryTile
          key={item.id}
          item={item}
          sizes="(min-width: 640px) 25vw, 33vw"
          className="aspect-square"
        />
      ))}
    </div>
  );
}
