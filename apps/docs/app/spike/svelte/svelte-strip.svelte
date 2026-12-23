<script lang="ts">
  import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";
  import { useOmbraRoot } from "@ombra/svelte/ombra-context";
  import { onMount, untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";

  import type { SpikePhoto } from "../photos";

  let { items, index }: { items: readonly SpikePhoto[]; index: number } = $props();

  const context = useOmbraRoot();

  // Thumbnails near the strip's view. Only they and the active one hold an image.
  const near = new SvelteSet<string>();

  let overflowing = $state(false);
  let ready = $state(false);
  let strip: HTMLElement;
  let row: HTMLElement;

  const controller = createThumbnailStrip((overflows) => {
    overflowing = overflows;
  });

  const watch = (itemId: string) => (button: HTMLElement) =>
    untrack(() =>
      controller.watch(button, (isNear) => {
        if (isNear) near.add(itemId);
        else near.delete(itemId);
      }),
    );

  // After the open's first frame, which does as little as it can (MAR-599).
  onMount(() => {
    let stop: (() => void) | undefined;

    const opening = setTimeout(() => {
      stop = controller.bind(strip, row);
      ready = true;
    });

    return () => {
      clearTimeout(opening);
      stop?.();
    };
  });

  $effect(() => {
    void [index, overflowing, ready, context.gallery.phase];

    untrack(() => {
      controller.centre(context.reduced ? "auto" : "smooth");
    });
  });
</script>

<nav
  bind:this={strip}
  data-slot="ombra-thumbnails"
  data-overflowing={overflowing ? "true" : "false"}
  aria-label="Thumbnails"
  class="touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[overflowing=true]:snap-x data-[overflowing=true]:snap-mandatory [@media(max-height:30rem)]:hidden"
>
  <div
    bind:this={row}
    data-slot="ombra-thumbnails-row"
    class="mx-auto flex w-max gap-2 px-1 in-data-[overflowing=true]:px-[max(0.25rem,calc(50%-1.375rem))]"
  >
    {#each items as item, at (item.id)}
      <button
        type="button"
        data-slot="ombra-thumbnail"
        data-active={at === index ? "true" : "false"}
        aria-current={at === index ? "true" : undefined}
        aria-label={item.alt}
        class="relative size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100"
        onclick={() => {
          context.goTo(item.id);
        }}
        {@attach watch(item.id)}
      >
        {#if at === index || near.has(item.id)}
          <img
            src={item.thumbSrc}
            alt=""
            class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
          />
        {/if}
      </button>
    {/each}
  </div>
</nav>
