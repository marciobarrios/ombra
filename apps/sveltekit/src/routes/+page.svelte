<!--
@component
Every Svelte recipe, rendered on SvelteKit's server and hydrated (MAR-745).
-->
<script lang="ts">
  import { goto } from "$app/navigation";
  import OmbraGallery from "@ombra/svelte/ombra-gallery.svelte";
  import OmbraGalleryGrid from "@ombra/svelte/ombra-gallery-grid.svelte";
  import OmbraHistory from "@ombra/svelte/ombra-history.svelte";

  import RecipesBench from "../../../docs/app/spike/svelte/svelte-recipes-bench.svelte";
  import { photos } from "../../../docs/app/spike/photos";

  const items = photos.slice(0, 5);
</script>

<RecipesBench />

<section data-testid="history" class="mx-auto mt-12 grid max-w-6xl gap-4 px-4">
  <h2 class="text-lg text-foreground">History entry and deep link</h2>
  <OmbraGallery {items}>
    <OmbraGalleryGrid />
    <OmbraHistory param="photo" {goto} />
  </OmbraGallery>
</section>
