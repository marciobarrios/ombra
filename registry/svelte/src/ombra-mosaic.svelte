<!--
@component
A justified mosaic layout for `OmbraGallery`: rows of equal height that fill the width, each photo in
its own frame, in reading order, with a "+N" tile when `max` leaves photos out. Plain CSS flexbox, so
it reflows at any width.
-->
<script lang="ts">
  import { activeIndex } from "@useombra/core/gallery-state";
  import type { OmbraGalleryItem } from "@useombra/core/types";
  import { cn } from "cn";
  import type { ClassValue } from "svelte/elements";

  import {
    frameRatio,
    overflowIndex,
    overflowLayout,
    ratioClasses,
  } from "../../ombra/gallery-layout";
  import { useOmbraGalleryItems, useOmbraRoot } from "./ombra-context";
  import OmbraGalleryTile from "./ombra-gallery-tile.svelte";

  type Props = {
    /** The most tiles to show, the overflow tile included. Leave it out to show every photo. */
    max?: number;
    /** The overflow tile's accessible name. */
    overflowLabel?: (hidden: number) => string;
    /** Set `--ombra-row-height` here or on an ancestor to change the row height. */
    class?: ClassValue;
  };

  let {
    max,
    overflowLabel = (hidden) => `${hidden} more photos`,
    class: className,
  }: Props = $props();

  const SIZES = "(min-width: 768px) 40vw, 70vw";

  // The tile grows by its ratio from a width of its ratio times the row height, and keeps that
  // ratio. A row of one wide photo on a narrow screen would stretch far past the target height.
  // The cap crops it instead: the thumbnail is a cover crop anyway.
  function tileClasses(item: OmbraGalleryItem): string {
    return cn(
      "max-h-[calc(var(--ombra-mosaic-row)*1.5)] grow-(--ombra-ratio) basis-[calc(var(--ombra-ratio)*var(--ombra-mosaic-row))]",
      ratioClasses(frameRatio(item.frame)),
    );
  }

  const getItems = useOmbraGalleryItems();
  const context = useOmbraRoot();
  const items = $derived(getItems());
  const closed = $derived(context.gallery.phase === "closed");
  const layout = $derived(overflowLayout(items.length, max));
  const firstHidden = $derived(layout.hidden > 0 ? items[layout.regular] : undefined);

  const overflow = $derived.by(() => {
    const openIndex = closed ? -1 : activeIndex(context.gallery);

    return items[overflowIndex(openIndex, layout.regular, items.length)];
  });
</script>

<!-- Each tile grows in proportion to its width over height, so every tile in a row stretches to the
same height. The trailing spacer takes the last row's spare width, so that row keeps the target height
instead of stretching. `--ombra-row-height` overrides the responsive default at every width. -->
<div
  data-slot="ombra-mosaic"
  class={cn(
    "flex flex-wrap items-start gap-2 [--ombra-mosaic-row:var(--ombra-row-height,8rem)] after:grow-[1000] after:content-[''] md:[--ombra-mosaic-row:var(--ombra-row-height,12rem)]",
    className,
  )}
>
  {#each items.slice(0, layout.regular) as item (item.id)}
    <OmbraGalleryTile {item} sizes={SIZES} class={tileClasses(item)} />
  {/each}
  {#if firstHidden && overflow}
    <!-- The tile keeps the first hidden photo's shape while it shows another one, so the rows behind
    the open viewer don't reflow. Its photo is a cover crop. -->
    <OmbraGalleryTile
      item={overflow}
      sizes={SIZES}
      aria-label={overflowLabel(layout.hidden)}
      data-overflow=""
      class={tileClasses(firstHidden)}
    >
      <!-- Hidden while the viewer is open, so the close lands on the bare photo and the count fades
      back in after it. -->
      <span
        aria-hidden="true"
        data-slot="ombra-mosaic-count"
        class={cn(
          "absolute inset-0 grid place-items-center rounded-[inherit] bg-black/50 text-2xl font-medium text-white tabular-nums transition-opacity duration-200 motion-reduce:transition-none",
          !closed && "opacity-0",
        )}>+{layout.hidden}</span
      >
    </OmbraGalleryTile>
  {/if}
</div>
