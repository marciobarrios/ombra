<script lang="ts">
  import OmbraBackdrop from "@ombra/svelte/ombra-backdrop.svelte";
  import OmbraContent from "@ombra/svelte/ombra-content.svelte";
  import OmbraCounter from "@ombra/svelte/ombra-counter.svelte";
  import OmbraMedia from "@ombra/svelte/ombra-media.svelte";
  import OmbraPortal from "@ombra/svelte/ombra-portal.svelte";
  import OmbraRoot from "@ombra/svelte/ombra-root.svelte";
  import OmbraSlide from "@ombra/svelte/ombra-slide.svelte";
  import OmbraSlides from "@ombra/svelte/ombra-slides.svelte";
  import OmbraTrigger from "@ombra/svelte/ombra-trigger.svelte";

  import { photos } from "../photos";
  import SveltePayloadTitle from "./svelte-payload-title.svelte";

  const messages = [
    { id: "m1", photos: photos.slice(0, 2) },
    { id: "m2", photos: photos.slice(2, 5) },
  ];

  const byId = new Map(photos.map((photo) => [photo.id, photo]));

  const photosOf = (messageId: string | null) =>
    messages.find((message) => message.id === messageId)?.photos ?? [];
</script>

<!-- One root for a feed of messages, each its own gallery. -->
<OmbraRoot
  itemIds={(messageId) => photosOf(messageId).map((photo) => photo.id)}
  morph="fade"
  onActiveIdChange={(itemId) => {
    (window.ombraActiveAsks ??= []).push(itemId);
  }}
>
  <ol class="grid gap-2">
    {#each messages as message (message.id)}
      <li class="flex gap-2">
        {#each message.photos as photo (photo.id)}
          <OmbraTrigger
            itemId={photo.id}
            payload={message.id}
            class="block size-20 overflow-hidden rounded-md"
          >
            <img
              src={photo.thumbSrc}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              class="size-full object-cover"
            />
          </OmbraTrigger>
        {/each}
      </li>
    {/each}
  </ol>
  <OmbraPortal>
    <OmbraBackdrop />
    <OmbraContent data-slot="ombra-viewer">
      <SveltePayloadTitle />
      <OmbraCounter class="p-3 font-mono text-xs" />
      <div class="min-h-0 flex-1">
        <OmbraSlides>
          {#snippet children(_index, itemId)}
            {const photo = $derived(byId.get(itemId))}
            {#if photo}
              <OmbraSlide {itemId}>
                <OmbraMedia width={photo.width} height={photo.height}>
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    width={photo.width}
                    height={photo.height}
                    draggable="false"
                  />
                </OmbraMedia>
              </OmbraSlide>
            {/if}
          {/snippet}
        </OmbraSlides>
      </div>
    </OmbraContent>
  </OmbraPortal>
</OmbraRoot>
