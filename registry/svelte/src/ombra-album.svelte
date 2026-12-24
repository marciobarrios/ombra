<!--
@component
A second recipe from the same public parts as the gallery: one cover opens the whole album, the header
holds the title and every control, photos render through `<picture>`, and there is no thumbnail strip
and no zoom. Each of those is a markup choice in this file and `ombra-album-viewer.svelte`.
-->
<script lang="ts">
  import { cn } from "cn";
  import type { ComponentProps } from "svelte";
  import type { ClassValue } from "svelte/elements";

  import OmbraAlbumPicture from "./ombra-album-picture.svelte";
  import type { OmbraAlbumPhoto } from "./ombra-album-picture.svelte";
  import OmbraAlbumViewer from "./ombra-album-viewer.svelte";
  import OmbraRoot from "./ombra-root.svelte";
  import OmbraTrigger from "./ombra-trigger.svelte";

  type Props = Omit<
    ComponentProps<typeof OmbraRoot>,
    "children" | "itemIds" | "payload" | "defaultPayload" | "onPayloadChange"
  > & {
    /** The album's name: the cover's label and the viewer's visible title. */
    title: string;
    /** The first photo is the cover. */
    photos: readonly OmbraAlbumPhoto[];
    class?: ClassValue;
  };

  let { title, photos, class: className, ...root }: Props = $props();

  const cover = $derived(photos[0]);
</script>

{#if cover}
  <OmbraRoot {...root} itemIds={photos.map((photo) => photo.id)}>
    <OmbraTrigger
      itemId={cover.id}
      class={cn(
        "relative block w-full overflow-hidden rounded-[6px] text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        className,
      )}
    >
      <!-- Without a height from `class`, the image's width and height give the cover its ratio,
      before it loads too. -->
      <OmbraAlbumPicture
        photo={cover}
        sizes="(min-width: 768px) 40vw, 100vw"
        class="h-full w-full object-cover"
      />
      <!-- The cover is named by this text, so speech input can say what it shows. -->
      <span
        class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/60 to-transparent p-3 pt-10 text-white"
      >
        <span class="text-base font-medium">{title}</span>
        <span class="font-mono text-xs">{photos.length} photos</span>
      </span>
    </OmbraTrigger>
    <OmbraAlbumViewer {title} {photos} />
  </OmbraRoot>
{/if}
