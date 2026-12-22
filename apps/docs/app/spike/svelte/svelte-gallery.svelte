<script lang="ts">
  import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
  import type { MorphEngine } from "@useombra/core/types";
  import OmbraRoot from "@ombra/svelte/ombra-root.svelte";
  import OmbraTrigger from "@ombra/svelte/ombra-trigger.svelte";

  // Plain class strings with no import of their own, kept in the registry for Tailwind to find.
  import {
    MASONRY_GRID,
    frameRatio,
    masonryClasses,
  } from "../../../../../registry/ombra/gallery-layout";
  import type { SpikePhoto } from "../photos";
  import SvelteViewer from "./svelte-viewer.svelte";

  type Props = {
    items: readonly SpikePhoto[];
    morph: MorphEngine;
    morphFallback: OmbraMorphFallback;
    slow: boolean;
  };

  let { items, morph, morphFallback, slow }: Props = $props();

  const tiles = $derived(masonryClasses(items.map((item) => frameRatio(item.frame))));
</script>

<OmbraRoot itemIds={items.map((item) => item.id)} {morph} {morphFallback} {slow}>
  <div data-slot="ombra-root" class="text-foreground">
    <div data-slot="ombra-gallery-grid" class={MASONRY_GRID}>
      {#each items as item, index (item.id)}
        <OmbraTrigger
          itemId={item.id}
          class="block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground {tiles[
            index
          ]}"
        >
          <img
            sizes="(min-width: 768px) 33vw, 50vw"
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
    <SvelteViewer {items} />
  </div>
</OmbraRoot>
