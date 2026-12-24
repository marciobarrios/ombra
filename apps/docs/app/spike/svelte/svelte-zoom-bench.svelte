<!--
@component
The `/spike/zoom` bench in Svelte: a viewer composed from the parts, with its own labels.
-->
<script lang="ts">
  import OmbraBackdrop from "@ombra/svelte/ombra-backdrop.svelte";
  import OmbraClose from "@ombra/svelte/ombra-close.svelte";
  import OmbraContent from "@ombra/svelte/ombra-content.svelte";
  import OmbraMedia from "@ombra/svelte/ombra-media.svelte";
  import OmbraPortal from "@ombra/svelte/ombra-portal.svelte";
  import OmbraRoot from "@ombra/svelte/ombra-root.svelte";
  import OmbraSlide from "@ombra/svelte/ombra-slide.svelte";
  import OmbraSlides from "@ombra/svelte/ombra-slides.svelte";
  import OmbraTrigger from "@ombra/svelte/ombra-trigger.svelte";
  import OmbraZoomIn from "@ombra/svelte/ombra-zoom-in.svelte";
  import OmbraZoomOut from "@ombra/svelte/ombra-zoom-out.svelte";
  import OmbraZoomReset from "@ombra/svelte/ombra-zoom-reset.svelte";
  import OmbraZoom from "@ombra/svelte/ombra-zoom.svelte";

  import type { SpikePhoto } from "../photos";
  import type { GalleryRecipe } from "../vanilla/recipe";
  import SveltePayloadTitle from "./svelte-payload-title.svelte";

  let { recipe }: { recipe: GalleryRecipe } = $props();

  const items = $derived(recipe.items);
  const labels = $derived(recipe.labels);
</script>

{#snippet media(item: SpikePhoto)}
  <OmbraMedia
    width={item.width}
    height={item.height}
    class="rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
  >
    <img
      sizes={recipe.sizes}
      srcset={item.srcSet}
      src={item.src}
      alt=""
      width={item.width}
      height={item.height}
      draggable="false"
      class="rounded-[inherit]"
    />
  </OmbraMedia>
{/snippet}

<OmbraRoot itemIds={items.map((item) => item.id)}>
  <div class="grid grid-cols-4 gap-3">
    {#each items as item (item.id)}
      <OmbraTrigger itemId={item.id} class="block aspect-square overflow-hidden rounded-[6px]">
        <img
          src={item.thumbSrc}
          alt={item.alt}
          width={item.width}
          height={item.height}
          class="h-full w-full object-cover"
        />
      </OmbraTrigger>
    {/each}
  </div>
  <OmbraPortal>
    <OmbraBackdrop />
    <OmbraContent data-slot="ombra-viewer">
      <SveltePayloadTitle />
      <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
        <header class="flex items-center justify-between gap-2 p-3">
          <OmbraClose aria-label={labels.close}>×</OmbraClose>
          <div class="flex gap-1">
            <OmbraZoomOut aria-label={labels.zoomOut}>−</OmbraZoomOut>
            <OmbraZoomReset aria-label={labels.zoomReset}>1</OmbraZoomReset>
            <OmbraZoomIn aria-label={labels.zoomIn}>+</OmbraZoomIn>
          </div>
        </header>
        <div class="min-h-0 flex-1">
          <OmbraSlides>
            {#snippet children(at, itemId)}
              {const item = $derived(items[at])}
              {#if item}
                <OmbraSlide {itemId} aria-label={item.alt}>
                  {#if recipe.zooms(at)}
                    <OmbraZoom>{@render media(item)}</OmbraZoom>
                  {:else}
                    {@render media(item)}
                  {/if}
                </OmbraSlide>
              {/if}
            {/snippet}
          </OmbraSlides>
        </div>
      </div>
    </OmbraContent>
  </OmbraPortal>
</OmbraRoot>
