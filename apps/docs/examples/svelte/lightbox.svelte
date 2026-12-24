<script lang="ts">
  import OmbraBackdrop from "$lib/components/ombra/ombra-backdrop.svelte";
  import OmbraClose from "$lib/components/ombra/ombra-close.svelte";
  import OmbraContent from "$lib/components/ombra/ombra-content.svelte";
  import OmbraMedia from "$lib/components/ombra/ombra-media.svelte";
  import OmbraPortal from "$lib/components/ombra/ombra-portal.svelte";
  import OmbraRoot from "$lib/components/ombra/ombra-root.svelte";
  import OmbraSlide from "$lib/components/ombra/ombra-slide.svelte";
  import OmbraSlides from "$lib/components/ombra/ombra-slides.svelte";
  import OmbraTrigger from "$lib/components/ombra/ombra-trigger.svelte";
  import OmbraZoom from "$lib/components/ombra/ombra-zoom.svelte";

  import { photos } from "./photos";
</script>

<OmbraRoot itemIds={photos.map((photo) => photo.id)}>
  <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
    {#each photos as photo (photo.id)}
      <OmbraTrigger itemId={photo.id} class="block aspect-square overflow-hidden rounded-md">
        <img
          src={photo.thumbSrc}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          class="size-full object-cover"
        />
      </OmbraTrigger>
    {/each}
  </div>

  <OmbraPortal>
    <OmbraBackdrop />
    <OmbraContent aria-label="Photos">
      <header class="flex justify-end p-3">
        <OmbraClose aria-label="Close">×</OmbraClose>
      </header>
      <div class="min-h-0 flex-1 pb-3">
        <OmbraSlides>
          <!-- Called only for the slides near view, so a large gallery stays light. -->
          {#snippet children(index)}
            {const photo = $derived(photos[index])}
            {#if photo}
              <OmbraSlide itemId={photo.id} aria-label={photo.alt}>
                <OmbraZoom>
                  <OmbraMedia width={photo.width} height={photo.height}>
                    <img
                      src={photo.src}
                      alt=""
                      width={photo.width}
                      height={photo.height}
                      draggable="false"
                      class="rounded-[6px]"
                    />
                  </OmbraMedia>
                </OmbraZoom>
              </OmbraSlide>
            {/if}
          {/snippet}
        </OmbraSlides>
      </div>
    </OmbraContent>
  </OmbraPortal>
</OmbraRoot>
