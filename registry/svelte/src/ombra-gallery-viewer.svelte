<!--
@component
The viewer of `OmbraGallery`, inside its root: every photo or video, the controls, the caption and the
thumbnail strip.
-->
<script lang="ts">
  import { activeIndex, isOpen } from "@useombra/core/gallery-state";
  import { loadAhead } from "@useombra/core/load-window";
  import type { OmbraGalleryItem } from "@useombra/core/types";
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";

  import OmbraBackdrop from "./ombra-backdrop.svelte";
  import OmbraCaption from "./ombra-caption.svelte";
  import OmbraChrome from "./ombra-chrome.svelte";
  import OmbraClose from "./ombra-close.svelte";
  import OmbraContent from "./ombra-content.svelte";
  import { useOmbraRoot } from "./ombra-context";
  import OmbraCounter from "./ombra-counter.svelte";
  import OmbraMedia from "./ombra-media.svelte";
  import OmbraNext from "./ombra-next.svelte";
  import OmbraPortal from "./ombra-portal.svelte";
  import OmbraPrevious from "./ombra-previous.svelte";
  import OmbraSlide from "./ombra-slide.svelte";
  import OmbraSlides from "./ombra-slides.svelte";
  import OmbraThumbnail from "./ombra-thumbnail.svelte";
  import OmbraThumbnails from "./ombra-thumbnails.svelte";
  import OmbraTitle from "./ombra-title.svelte";
  import OmbraVideo from "./ombra-video.svelte";
  import OmbraZoomIn from "./ombra-zoom-in.svelte";
  import OmbraZoomOut from "./ombra-zoom-out.svelte";
  import OmbraZoomReset from "./ombra-zoom-reset.svelte";
  import OmbraZoom from "./ombra-zoom.svelte";

  let { items, thumbnails }: { items: readonly OmbraGalleryItem[]; thumbnails: boolean } = $props();

  const context = useOmbraRoot();
  const index = $derived(Math.max(0, activeIndex(context.gallery)));
  const viewing = $derived(isOpen(context.gallery));
  const active = $derived(items[index]);

  // Photos whose full-size source has decoded, so the slide can drop its thumbnail. They stay, so
  // changing selection never downgrades an outgoing photo.
  const sharp = new SvelteSet<string>();

  $effect(() => {
    if (!viewing) return;

    const at = index;
    const photos = items;

    return untrack(() =>
      loadAhead(
        photos,
        at,
        (itemId) => sharp.has(itemId),
        (itemId) => sharp.add(itemId),
      ),
    );
  });

  function announce(itemId: string, position: number, count: number) {
    const item = items.find((candidate) => candidate.id === itemId);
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

{#snippet media(item: OmbraGalleryItem, current: boolean)}
  {const decoded = $derived(sharp.has(item.id))}
  <OmbraMedia
    width={item.width}
    height={item.height}
    class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5"
  >
    <img
      data-slot="ombra-image"
      data-active={current ? "true" : "false"}
      sizes="100vw"
      srcset={decoded ? item.srcSet : undefined}
      src={decoded ? item.src : item.thumbSrc}
      alt={current ? item.alt : ""}
      fetchpriority={current ? "high" : "low"}
      width={item.width}
      height={item.height}
      draggable="false"
      class="rounded-[inherit] group-data-[status=error]/media:opacity-0"
    />
    <!-- A failed photo keeps its box, and the viewer stays usable around it. -->
    <span
      data-slot="ombra-media-fallback"
      class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
    >
      This photo could not load.
    </span>
    <!-- A video plays over its poster, which is what the morph flies. -->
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
    <OmbraTitle class="sr-only">{active?.alt || active?.caption || "Photo"}</OmbraTitle>
    <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
      <OmbraChrome>
        <header
          class="flex touch-none flex-col gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 flex-col items-start gap-2">
              <OmbraCounter
                class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"
              />
            </div>
            <div class="flex items-center gap-1">
              <OmbraZoomOut aria-label="Zoom out">{@render icon("M4 10 H16")}</OmbraZoomOut>
              <OmbraZoomReset aria-label="Reset zoom">
                <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
                  <rect
                    x="5"
                    y="5"
                    width="10"
                    height="10"
                    rx="1.5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                  />
                </svg>
              </OmbraZoomReset>
              <OmbraZoomIn aria-label="Zoom in">
                {@render icon("M10 4 V16 M4 10 H16")}
              </OmbraZoomIn>
              <OmbraClose aria-label="Close">
                {@render icon("M5 5 L15 15 M15 5 L5 15")}
              </OmbraClose>
            </div>
          </div>
        </header>
      </OmbraChrome>

      <div class="relative min-h-0 min-w-0 flex-1">
        <OmbraSlides aria-label="Photographs" {announce}>
          <!-- Only the slides near view are rendered, from their index (MAR-581). -->
          {#snippet children(at, itemId)}
            {const item = $derived(items[at])}
            {#if item}
              <OmbraSlide {itemId} aria-label={`${at + 1} of ${items.length}`}>
                <!-- A video slide does not zoom. -->
                {#if item.video}
                  {@render media(item, at === index)}
                {:else}
                  <OmbraZoom>{@render media(item, at === index)}</OmbraZoom>
                {/if}
              </OmbraSlide>
            {/if}
          {/snippet}
        </OmbraSlides>
        <OmbraChrome
          class="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-[max(0.5rem,env(safe-area-inset-left))] rtl:ps-[max(0.5rem,env(safe-area-inset-right))]"
        >
          <div data-slot="ombra-nav" class="flex">
            <!-- Right to left, previous points right and next points left. -->
            <OmbraPrevious
              aria-label="Previous photo"
              class="pointer-events-auto bg-(--ombra-surface)/40"
            >
              {@render icon("M12 4 L6 10 L12 16", "size-5 rtl:-scale-x-100")}
            </OmbraPrevious>
          </div>
        </OmbraChrome>
        <OmbraChrome
          class="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-[max(0.5rem,env(safe-area-inset-right))] rtl:pe-[max(0.5rem,env(safe-area-inset-left))]"
        >
          <div data-slot="ombra-nav" class="flex">
            <OmbraNext aria-label="Next photo" class="pointer-events-auto bg-(--ombra-surface)/40">
              {@render icon("M8 4 L14 10 L8 16", "size-5 rtl:-scale-x-100")}
            </OmbraNext>
          </div>
        </OmbraChrome>
      </div>

      <OmbraChrome>
        <footer
          class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
        >
          <OmbraCaption class="mb-3 [@media(max-height:30rem)]:mb-0">{active?.caption}</OmbraCaption>
          {#if thumbnails}
            <!-- A short landscape phone needs the height for the photo; the arrows still navigate. -->
            <OmbraThumbnails aria-label="Thumbnails" class="[@media(max-height:30rem)]:hidden">
              {#each items as item (item.id)}
                <OmbraThumbnail
                  itemId={item.id}
                  aria-label={item.video ? `Video: ${item.alt}` : item.alt}
                  class="relative"
                >
                  <!-- The grid's source, so the strip costs no extra request. -->
                  <img
                    src={item.thumbSrc}
                    alt=""
                    class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
                  />
                  <!-- A small play mark, so a video reads as one at a glance. -->
                  {#if item.video}
                    <span
                      data-slot="ombra-video-marker"
                      aria-hidden="true"
                      class="pointer-events-none absolute bottom-0.5 left-0.5 flex size-4 items-center justify-center rounded-full bg-black/60 text-white"
                    >
                      <svg viewBox="0 0 24 24" class="size-2.5" aria-hidden="true">
                        <path
                          d="M8 6 L18 12 L8 18 Z"
                          fill="currentColor"
                          stroke="currentColor"
                          stroke-width="3"
                          stroke-linejoin="round"
                        />
                      </svg>
                    </span>
                  {/if}
                </OmbraThumbnail>
              {/each}
            </OmbraThumbnails>
          {/if}
        </footer>
      </OmbraChrome>
    </div>
  </OmbraContent>
</OmbraPortal>
