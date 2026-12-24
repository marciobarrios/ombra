<!--
@component
The thumbnail strip: a horizontal scroller around `OmbraThumbnail`s. It keeps the active one in view,
snaps once the thumbnails overflow it, and then fades a cue in at each end with more beyond. Name it
with `aria-label` in the reader's language. With fewer than two items it renders nothing.
-->
<script lang="ts">
  import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { setOmbraStrip, useOmbraRoot } from "./ombra-context";

  type Props = Omit<HTMLAttributes<HTMLElement>, "children"> & { children?: Snippet };

  let { class: className, children, ...props }: Props = $props();

  const context = useOmbraRoot();
  const single = $derived(context.gallery.itemIds.length < 2);
  const activeId = $derived(context.gallery.activeId);
  const phase = $derived(context.gallery.phase);

  let overflowing = $state(false);
  let ready = $state(false);
  let strip = $state.raw<HTMLElement | null>(null);
  let row = $state.raw<HTMLElement | null>(null);

  const controller = createThumbnailStrip((overflows) => {
    overflowing = overflows;
  });

  setOmbraStrip(controller.watch);

  // After the open's first frame, which does as little as it can (MAR-599).
  $effect(() => {
    if (!strip || !row) return;

    const nodes = { strip, row };
    let stop: (() => void) | undefined;

    const opening = setTimeout(() => {
      stop = controller.bind(nodes.strip, nodes.row);
      ready = true;
    });

    return () => {
      clearTimeout(opening);
      stop?.();
    };
  });

  $effect(() => {
    void [activeId, phase, overflowing, ready];

    const behavior = context.reduced ? "auto" : "smooth";

    untrack(() => {
      controller.centre(behavior);
    });
  });

  // The cues fade on the strip's scroll timeline: the start one in over the first 20px, the end one
  // out over the last 20px. They show only while the strip overflows, motion is allowed and the
  // browser has scroll timelines. The `ombra-edge-fade` keyframe ships in Ombra's CSS.
  const CUE =
    "pointer-events-none absolute inset-y-1 z-1 hidden w-5 animate-ombra-edge-fade [animation-timeline:--ombra-strip]";

  const CUE_SHOWN =
    "motion-safe:supports-[(animation-timeline:--ombra-strip)_and_(scroll-timeline:--ombra-strip_inline)_and_(timeline-scope:--ombra-strip)_and_(animation-range:calc(100%_-_20px)_100%)]:block";
</script>

{#if !single}
  <div
    data-slot="ombra-thumbnails-frame"
    class="relative min-w-0 [timeline-scope:--ombra-strip]"
  >
    <nav
      {...props}
      bind:this={strip}
      data-slot="ombra-thumbnails"
      data-overflowing={overflowing ? "true" : "false"}
      class={cn(
        "touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        overflowing && "snap-x snap-mandatory",
        className,
      )}
    >
      <!-- Half a default thumbnail each side, so the first and last can rest centred. -->
      <div
        bind:this={row}
        data-slot="ombra-thumbnails-row"
        class={cn(
          "mx-auto flex w-max gap-2",
          overflowing ? "px-[max(0.25rem,calc(50%-1.375rem))]" : "px-1",
        )}
      >
        {@render children?.()}
      </div>
    </nav>
    <!-- The strip's scroll timeline runs from its start edge, the right one right to left. -->
    <span
      data-slot="ombra-strip-edge-start"
      aria-hidden="true"
      class={cn(
        CUE,
        overflowing && CUE_SHOWN,
        "start-0 bg-[linear-gradient(to_right,var(--ombra-surface),transparent)] [animation-range:0px_20px] rtl:bg-[linear-gradient(to_left,var(--ombra-surface),transparent)]",
      )}
    ></span>
    <span
      data-slot="ombra-strip-edge-end"
      aria-hidden="true"
      class={cn(
        CUE,
        overflowing && CUE_SHOWN,
        "end-0 bg-[linear-gradient(to_left,var(--ombra-surface),transparent)] [animation-direction:reverse] [animation-range:calc(100%_-_20px)_100%] rtl:bg-[linear-gradient(to_right,var(--ombra-surface),transparent)]",
      )}
    ></span>
  </div>
{/if}
