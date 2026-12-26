import { createGalleryTile } from "@useombra/web";

import type { SpikePhoto } from "../photos";
import { MOSAIC_MAX, album, recipeItems } from "../recipes/recipe-items";

const RECIPES = `
  <div class="grid gap-12">
    <section data-testid="masonry"><ombra-gallery></ombra-gallery></section>
    <section data-testid="squares">
      <ombra-gallery><div class="grid grid-cols-3 gap-1 sm:grid-cols-4"></div></ombra-gallery>
    </section>
    <section data-testid="bento">
      <ombra-gallery><ombra-bento></ombra-bento></ombra-gallery>
    </section>
    <section data-testid="mosaic">
      <ombra-gallery><ombra-mosaic max="${MOSAIC_MAX}"></ombra-mosaic></ombra-gallery>
    </section>
    <section data-testid="album" class="max-w-xl">
      <ombra-album name="Coast and city"></ombra-album>
    </section>
  </div>`;

/** A layout of its own, as in the docs' cropped thumbnails example. */
const squareTile = (item: SpikePhoto) =>
  createGalleryTile(item, {
    sizes: "(min-width: 640px) 25vw, 33vw",
    className: "aspect-square",
  }).element;

/** The `/spike/recipes` bench on the elements: the same recipes, items and test IDs. */
export function mountRecipesBench(host: HTMLElement) {
  host.innerHTML = RECIPES;
  host
    .querySelector("[data-testid=squares] ombra-gallery > div")
    ?.append(...recipeItems.squares.map(squareTile));

  for (const recipe of ["masonry", "squares", "bento", "mosaic"] as const) {
    const gallery = host.querySelector<HTMLElementTagNameMap["ombra-gallery"]>(
      `[data-testid=${recipe}] ombra-gallery`,
    );

    if (gallery) gallery.items = recipeItems[recipe];
  }

  const cover = host.querySelector("ombra-album");

  if (cover) cover.photos = album;
}
