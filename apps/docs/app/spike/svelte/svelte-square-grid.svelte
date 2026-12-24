<script lang="ts">
  import { useOmbraGalleryItems } from "@ombra/svelte/ombra-context";
  import OmbraGalleryTile from "@ombra/svelte/ombra-gallery-tile.svelte";

  const items = useOmbraGalleryItems();
</script>

<div class="grid grid-cols-3 gap-1 sm:grid-cols-4">
  {#each items() as item (item.id)}
    <OmbraGalleryTile {item} sizes="(min-width: 640px) 25vw, 33vw" class="aspect-square" />
  {/each}
</div>
