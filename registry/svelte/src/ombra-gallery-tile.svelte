<!--
@component
One trigger: a button holding the item's cover-cropped thumbnail, named by its `alt`. A video item's
tile adds a play badge, and its `duration` in a corner when it has one, and says it plays the video
and, with the same text, for how long. Children draw over the photo.
-->
<script lang="ts">
  import type { OmbraGalleryItem } from "@useombra/core/types";
  import { formatDuration } from "@useombra/core/video-playback";
  import { cn } from "cn";
  import type { ComponentProps } from "svelte";

  import OmbraTrigger from "./ombra-trigger.svelte";

  type Props = Omit<ComponentProps<typeof OmbraTrigger>, "itemId"> & {
    /** The photo the tile shows and opens. */
    item: OmbraGalleryItem;
    /** The thumbnail's `sizes`, for the tile's width in the layout. */
    sizes?: string;
  };

  let {
    item,
    sizes = "(min-width: 768px) 30vw, 50vw",
    class: className,
    mediaRef,
    "aria-label": label,
    children,
    ...props
  }: Props = $props();

  // A video's poster and badge share a box, so the morph hides both while it flies.
  let poster = $state.raw<HTMLElement | null>(null);

  const clock = $derived(
    item.video && item.duration !== undefined ? formatDuration(item.duration) : null,
  );

  const base = $derived(label ?? (item.video ? `Play video: ${item.alt}` : undefined));

  // The visible duration is part of the name, even a caller's, so a voice command that reads it
  // still works.
  const name = $derived(clock && base ? `${base}, ${clock}` : base);
</script>

{#snippet thumbnail()}
  <img
    {sizes}
    srcset={item.srcSet}
    src={item.thumbSrc}
    alt={item.alt}
    width={item.width}
    height={item.height}
    class="h-full w-full rounded-[inherit] object-cover"
  />
{/snippet}

<OmbraTrigger
  {...props}
  aria-label={name}
  mediaRef={mediaRef ?? poster}
  itemId={item.id}
  class={cn(
    "group/tile relative block min-w-0 overflow-hidden rounded-[6px] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:inset-ring after:inset-ring-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
    className,
  )}
>
  {#if item.video}
    <span bind:this={poster} class="block h-full w-full rounded-[inherit]">
      {@render thumbnail()}
      <!-- Where a pointer can hover, the badge fades and grows in on hover and on keyboard focus. On
      touch it always shows, so the tile still reads as a video. Reduced motion keeps the fade. -->
      <span
        data-slot="ombra-play-badge"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <span
          class="flex size-11 scale-90 items-center justify-center rounded-full bg-white/90 text-neutral-900 opacity-0 shadow-[0_4px_12px_rgb(0_0_0/0.25)] ring-1 ring-black/5 backdrop-blur-md transition-[opacity,scale] duration-200 ease-out group-hover/tile:scale-100 group-hover/tile:opacity-100 group-focus-visible/tile:scale-100 group-focus-visible/tile:opacity-100 motion-reduce:scale-100 [@media(hover:none)]:scale-100 [@media(hover:none)]:opacity-100"
        >
          <!-- The stroke rounds the triangle's corners. Its box sits 1px right of centre: centred
          exactly, its weight reads to the left, and centring its area pushes the tip too far. -->
          <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
            <path
              d="M8 6 L18 12 L8 18 Z"
              fill="currentColor"
              stroke="currentColor"
              stroke-width="3"
              stroke-linejoin="round"
            />
          </svg>
        </span>
      </span>
      {#if clock}
        <span
          data-slot="ombra-video-duration"
          class="pointer-events-none absolute right-1.5 bottom-1.5 rounded-[4px] bg-black/60 px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium text-white tabular-nums backdrop-blur-sm"
          >{clock}</span
        >
      {/if}
    </span>
  {:else}
    {@render thumbnail()}
  {/if}
  {@render children?.()}
</OmbraTrigger>
