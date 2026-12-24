<!--
@component
The viewer of `OmbraAlbum`, inside its root.
-->
<script lang="ts">
  import OmbraAlbumPicture from "./ombra-album-picture.svelte";
  import type { OmbraAlbumPhoto } from "./ombra-album-picture.svelte";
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
  import OmbraTitle from "./ombra-title.svelte";

  let { title, photos }: { title: string; photos: readonly OmbraAlbumPhoto[] } = $props();

  const context = useOmbraRoot();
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

<OmbraPortal>
  <OmbraBackdrop />
  <OmbraContent data-slot="ombra-album">
    <OmbraChrome>
      <header
        data-slot="ombra-album-header"
        class="flex touch-none items-center gap-1 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))]"
      >
        <div class="flex min-w-0 flex-1 flex-col">
          <OmbraTitle class="truncate text-base font-medium">{title}</OmbraTitle>
          <OmbraCounter
            class="font-mono text-xs whitespace-nowrap text-(--ombra-ink)/70 tabular-nums"
          >
            {#snippet children({ position, count })}{position} of {count}{/snippet}
          </OmbraCounter>
        </div>
        <!-- Right to left, previous points right and next points left. -->
        <OmbraPrevious aria-label="Previous photo">
          {@render icon("M12 4 L6 10 L12 16", "size-5 rtl:-scale-x-100")}
        </OmbraPrevious>
        <OmbraNext aria-label="Next photo">
          {@render icon("M8 4 L14 10 L8 16", "size-5 rtl:-scale-x-100")}
        </OmbraNext>
        <OmbraClose aria-label="Close album">
          {@render icon("M5 5 L15 15 M15 5 L5 15")}
        </OmbraClose>
      </header>
    </OmbraChrome>

    <div class="relative min-h-0 min-w-0 flex-1">
      <!-- Album photos have no thumbnail to show while a slide mounts, so every one stays. -->
      <OmbraSlides aria-label={title} mountReach={Infinity}>
        {#snippet children(at, itemId)}
          {const photo = $derived(photos[at])}
          {#if photo}
            <OmbraSlide {itemId} aria-label={photo.alt} class="flex-col">
              <div class="flex min-h-0 w-full flex-1 px-3 [container-type:size]">
                <OmbraMedia
                  width={photo.width}
                  height={photo.height}
                  class="group/media rounded-[6px] data-[status=error]:bg-(--ombra-ink)/5"
                >
                  <!-- `<picture>` lays out as its image, so the image fills the media itself. -->
                  <OmbraAlbumPicture
                    {photo}
                    sizes="100vw"
                    class="h-full w-full rounded-[6px] object-contain group-data-[status=error]/media:opacity-0"
                  />
                  <!-- A failed photo keeps its box, and the viewer stays usable around it. -->
                  <span
                    data-slot="ombra-media-fallback"
                    class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
                  >
                    This photo could not load.
                  </span>
                </OmbraMedia>
              </div>
              <OmbraChrome
                class="w-full pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
              >
                <OmbraCaption
                  described={itemId === context.gallery.activeId && Boolean(photo.caption)}
                >
                  {photo.caption}
                </OmbraCaption>
              </OmbraChrome>
            </OmbraSlide>
          {/if}
        {/snippet}
      </OmbraSlides>
    </div>
  </OmbraContent>
</OmbraPortal>
