<script lang="ts">
  import { activeIndex, isOpen } from "@useombra/core/gallery-state";
  import { loadAhead } from "@useombra/core/load-window";
  import OmbraBackdrop from "@ombra/svelte/ombra-backdrop.svelte";
  import OmbraCaption from "@ombra/svelte/ombra-caption.svelte";
  import OmbraChrome from "@ombra/svelte/ombra-chrome.svelte";
  import OmbraClose from "@ombra/svelte/ombra-close.svelte";
  import OmbraContent from "@ombra/svelte/ombra-content.svelte";
  import { useOmbraRoot } from "@ombra/svelte/ombra-context";
  import OmbraCounter from "@ombra/svelte/ombra-counter.svelte";
  import OmbraMedia from "@ombra/svelte/ombra-media.svelte";
  import OmbraNext from "@ombra/svelte/ombra-next.svelte";
  import OmbraPortal from "@ombra/svelte/ombra-portal.svelte";
  import OmbraPrevious from "@ombra/svelte/ombra-previous.svelte";
  import OmbraSlide from "@ombra/svelte/ombra-slide.svelte";
  import OmbraSlides from "@ombra/svelte/ombra-slides.svelte";
  import OmbraThumbnail from "@ombra/svelte/ombra-thumbnail.svelte";
  import OmbraThumbnails from "@ombra/svelte/ombra-thumbnails.svelte";
  import OmbraTitle from "@ombra/svelte/ombra-title.svelte";
  import OmbraVideo from "@ombra/svelte/ombra-video.svelte";
  import OmbraZoomIn from "@ombra/svelte/ombra-zoom-in.svelte";
  import OmbraZoomOut from "@ombra/svelte/ombra-zoom-out.svelte";
  import OmbraZoomReset from "@ombra/svelte/ombra-zoom-reset.svelte";
  import OmbraZoom from "@ombra/svelte/ombra-zoom.svelte";
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";

  import type { SpikePhoto } from "../photos";
  import type { GalleryRecipe } from "../vanilla/recipe";

  let { recipe }: { recipe: GalleryRecipe } = $props();

  const context = useOmbraRoot();
  const items = $derived(recipe.items);
  const labels = $derived(recipe.labels);
  const index = $derived(Math.max(0, activeIndex(context.gallery)));
  const viewing = $derived(isOpen(context.gallery));
  const active = $derived(items[index]);

  // Photos whose full-size file can paint.
  const sharp = new SvelteSet<string>();

  $effect(() => {
    if (!viewing || !recipe.decodesAhead) return;

    const at = index;

    return untrack(() =>
      loadAhead(
        items,
        at,
        (itemId) => sharp.has(itemId),
        (itemId) => sharp.add(itemId),
      ),
    );
  });

  function announce(_itemId: string, position: number, count: number) {
    const item = items[position - 1];
    const slide = `${item?.video ? "Video" : "Image"} ${position} of ${count}`;

    return item?.caption ? `${slide}. ${item.caption}` : slide;
  }
</script>

{#snippet icon(path: string, size = "size-5")}
  <svg viewBox="0 0 20 20" class={size} aria-hidden="true">
    <path
      d={path}
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
{/snippet}

{#snippet media(item: SpikePhoto, at: number)}
  {const full = $derived(!recipe.decodesAhead || sharp.has(item.id))}
  <OmbraMedia
    width={item.width}
    height={item.height}
    class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5"
  >
    <img
      data-slot="ombra-image"
      data-active={at === index ? "true" : "false"}
      sizes={recipe.sizes}
      srcset={full ? item.srcSet : undefined}
      src={full ? item.src : item.thumbSrc}
      alt={at === index ? item.alt : ""}
      fetchpriority={at === index ? "high" : "low"}
      width={item.width}
      height={item.height}
      draggable="false"
      class="rounded-[inherit] group-data-[status=error]/media:opacity-0"
    />
    <span
      data-slot="ombra-media-fallback"
      class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
    >
      This photo could not load.
    </span>
    {#if item.video}
      <OmbraVideo>
        {#each item.video as source (source.src)}
          <source src={source.src} type={source.type} />
        {/each}
      </OmbraVideo>
    {/if}
  </OmbraMedia>
{/snippet}

<OmbraPortal>
  <OmbraBackdrop />
  <OmbraContent data-slot="ombra-viewer">
    <OmbraTitle class="sr-only">{active?.alt}</OmbraTitle>
    <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
      <OmbraChrome>
        <header
          class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
        >
          <OmbraCounter
            class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"
          />
          <div class="flex items-center gap-1">
            <OmbraZoomOut aria-label={labels.zoomOut}>{@render icon("M4 10 H16")}</OmbraZoomOut>
            <OmbraZoomReset aria-label={labels.zoomReset}>
              {@render icon("M5 5 H15 V15 H5 Z")}
            </OmbraZoomReset>
            <OmbraZoomIn aria-label={labels.zoomIn}>
              {@render icon("M10 4 V16 M4 10 H16")}
            </OmbraZoomIn>
            <OmbraClose aria-label={labels.close}>
              {@render icon("M5 5 L15 15 M15 5 L5 15")}
            </OmbraClose>
          </div>
        </header>
      </OmbraChrome>
      <div class="relative min-h-0 min-w-0 flex-1">
        <OmbraSlides aria-label="Photographs" {announce}>
          {#snippet children(at, itemId)}
            {const item = $derived(items[at])}
            {#if item}
              <OmbraSlide {itemId} aria-label={recipe.slideLabel(item, at + 1, items.length)}>
                {#if !item.video && recipe.zooms(at)}
                  <OmbraZoom>{@render media(item, at)}</OmbraZoom>
                {:else}
                  {@render media(item, at)}
                {/if}
              </OmbraSlide>
            {/if}
          {/snippet}
        </OmbraSlides>
        <OmbraChrome class="pointer-events-none absolute inset-y-0 start-2 flex items-center">
          <OmbraPrevious
            aria-label={labels.previous}
            class="pointer-events-auto bg-(--ombra-surface)/40"
          >
            {@render icon("M12 4 L6 10 L12 16", "size-5 rtl:-scale-x-100")}
          </OmbraPrevious>
        </OmbraChrome>
        <OmbraChrome class="pointer-events-none absolute inset-y-0 end-2 flex items-center">
          <OmbraNext aria-label={labels.next} class="pointer-events-auto bg-(--ombra-surface)/40">
            {@render icon("M8 4 L14 10 L8 16", "size-5 rtl:-scale-x-100")}
          </OmbraNext>
        </OmbraChrome>
      </div>
      <OmbraChrome>
        <footer
          class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
        >
          <OmbraCaption class="mb-3 [@media(max-height:30rem)]:mb-0">{active?.caption}</OmbraCaption>
          {#if recipe.thumbnails}
            <OmbraThumbnails aria-label="Thumbnails" class="[@media(max-height:30rem)]:hidden">
              {#each items as item (item.id)}
                <OmbraThumbnail itemId={item.id} aria-label={item.alt} class="relative">
                  <img
                    src={item.thumbSrc}
                    alt=""
                    class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
                  />
                </OmbraThumbnail>
              {/each}
            </OmbraThumbnails>
          {/if}
        </footer>
      </OmbraChrome>
    </div>
  </OmbraContent>
</OmbraPortal>
