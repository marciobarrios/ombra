<!--
@component
The `/spike/recipes` bench in Svelte: the same recipes, items and test IDs.
-->
<script lang="ts">
  import OmbraAlbum from "@ombra/svelte/ombra-album.svelte";
  import OmbraBento from "@ombra/svelte/ombra-bento.svelte";
  import OmbraGallery from "@ombra/svelte/ombra-gallery.svelte";
  import OmbraMosaic from "@ombra/svelte/ombra-mosaic.svelte";

  import { MOSAIC_MAX, album, recipeItems } from "../recipes/recipe-items";
  import SvelteSquareGrid from "./svelte-square-grid.svelte";
</script>

<div class="grid gap-12">
  <section data-testid="masonry">
    <OmbraGallery items={recipeItems.masonry} />
  </section>
  <section data-testid="squares">
    <OmbraGallery items={recipeItems.squares}><SvelteSquareGrid /></OmbraGallery>
  </section>
  <section data-testid="bento">
    <OmbraGallery items={recipeItems.bento}><OmbraBento /></OmbraGallery>
  </section>
  <section data-testid="mosaic">
    <OmbraGallery items={recipeItems.mosaic}><OmbraMosaic max={MOSAIC_MAX} /></OmbraGallery>
  </section>
  <section data-testid="album" class="max-w-xl">
    <OmbraAlbum title="Coast and city" photos={album} />
  </section>
</div>
