<!--
@component
The default layout: columns of equal width, each tile in its item's `frame`, stacked without gaps.
Each photo goes to the shortest column, so Tab and the viewer's slides follow the item order. Give
each item a `frame` of its `width / height` for an uncropped masonry.
-->
<script lang="ts">
  import { cn } from "cn";
  import type { ClassValue } from "svelte/elements";

  import { MASONRY_GRID, frameRatio, masonryClasses } from "../../ombra/gallery-layout";
  import { useOmbraGalleryItems } from "./ombra-context";
  import OmbraGalleryTile from "./ombra-gallery-tile.svelte";

  let { class: className }: { class?: ClassValue } = $props();

  const getItems = useOmbraGalleryItems();
  const items = $derived(getItems());
  const tiles = $derived(masonryClasses(items.map((item) => frameRatio(item.frame))));
</script>

<div data-slot="ombra-gallery-grid" class={cn(MASONRY_GRID, className)}>
  {#each items as item, index (item.id)}
    <OmbraGalleryTile {item} sizes="(min-width: 768px) 33vw, 50vw" class={tiles[index]} />
  {/each}
</div>
