<script lang="ts">
  import OmbraRoot from "@ombra/svelte/ombra-root.svelte";
  import OmbraTrigger from "@ombra/svelte/ombra-trigger.svelte";
  import type { ComponentProps } from "svelte";

  // Plain class strings with no import of their own, kept in the registry for Tailwind to find.
  import {
    MASONRY_GRID,
    frameRatio,
    masonryClasses,
  } from "../../../../../registry/ombra/gallery-layout";
  import type { GalleryRecipe } from "../vanilla/recipe";
  import SvelteViewer from "./svelte-viewer.svelte";

  type Props = Omit<ComponentProps<typeof OmbraRoot>, "itemIds" | "children"> & {
    recipe: GalleryRecipe;
  };

  let { recipe, ...root }: Props = $props();

  const items = $derived(recipe.items);
  const masonry = $derived(recipe.layout === "masonry");
  const tiles = $derived(masonry ? masonryClasses(items.map((item) => frameRatio(item.frame))) : []);
</script>

<OmbraRoot {...root} itemIds={items.map((item) => item.id)}>
  <div data-slot="ombra-root" class="text-foreground">
    <div
      data-slot="ombra-gallery-grid"
      class={masonry ? MASONRY_GRID : "grid grid-cols-4 gap-3"}
    >
      {#each items as item, index (item.id)}
        <OmbraTrigger
          itemId={item.id}
          aria-label={item.video ? `Play video: ${item.alt}` : undefined}
          class="block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground {tiles[
            index
          ] ?? 'aspect-square'}"
        >
          <img
            sizes={masonry ? "(min-width: 768px) 33vw, 50vw" : "25vw"}
            srcset={item.srcSet}
            src={item.thumbSrc}
            alt={item.alt}
            width={item.width}
            height={item.height}
            class="h-full w-full rounded-[inherit] object-cover"
          />
        </OmbraTrigger>
      {/each}
    </div>
    <SvelteViewer {recipe} />
  </div>
</OmbraRoot>
