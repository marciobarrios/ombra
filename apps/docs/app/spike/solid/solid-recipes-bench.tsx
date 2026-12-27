/** @jsxImportSource @solidjs/web */
import { OmbraAlbum } from "@ombra/solid/ombra-album";
import { OmbraBento } from "@ombra/solid/ombra-bento";
import { useOmbraGalleryItems } from "@ombra/solid/ombra-context";
import { OmbraGallery } from "@ombra/solid/ombra-gallery";
import { OmbraGalleryTile } from "@ombra/solid/ombra-gallery-tile";
import { OmbraMosaic } from "@ombra/solid/ombra-mosaic";
import { For } from "solid-js";

import { MOSAIC_MAX, album, recipeItems } from "../recipes/recipe-items";

/** A layout of its own, as in the docs' cropped thumbnails example. */
function SquareGrid() {
  const items = useOmbraGalleryItems();

  return (
    <div class="grid grid-cols-3 gap-1 sm:grid-cols-4">
      <For each={items()} keyed={(item) => item.id}>
        {(item) => (
          <OmbraGalleryTile
            item={item()}
            sizes="(min-width: 640px) 25vw, 33vw"
            class="aspect-square"
          />
        )}
      </For>
    </div>
  );
}

/** The `/spike/recipes` bench in Solid: the same recipes, items and test IDs. */
export function SolidRecipesBench() {
  return (
    <div class="grid gap-12">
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
      <section data-testid="album" class="max-w-xl">
        <OmbraAlbum title="Coast and city" photos={album} />
      </section>
    </div>
  );
}
