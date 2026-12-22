<script lang="ts">
  import { activeIndex, isOpen } from "@useombra/core/gallery-state";
  import { loadAhead } from "@useombra/core/load-window";
  import OmbraBackdrop from "@ombra/svelte/ombra-backdrop.svelte";
  import OmbraClose from "@ombra/svelte/ombra-close.svelte";
  import OmbraContent from "@ombra/svelte/ombra-content.svelte";
  import { useOmbraRoot } from "@ombra/svelte/ombra-context";
  import OmbraMedia from "@ombra/svelte/ombra-media.svelte";
  import OmbraPortal from "@ombra/svelte/ombra-portal.svelte";
  import OmbraSlide from "@ombra/svelte/ombra-slide.svelte";
  import OmbraSlides from "@ombra/svelte/ombra-slides.svelte";
  import OmbraTitle from "@ombra/svelte/ombra-title.svelte";
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";

  import type { SpikePhoto } from "../photos";
  import SvelteStrip from "./svelte-strip.svelte";

  let { items }: { items: readonly SpikePhoto[] } = $props();

  const context = useOmbraRoot();
  const index = $derived(Math.max(0, activeIndex(context.gallery)));
  const viewing = $derived(isOpen(context.gallery));
  const active = $derived(items[index]);

  // Photos whose full-size file can paint.
  const sharp = new SvelteSet<string>();

  $effect(() => {
    if (!viewing) return;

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
    const caption = items[position - 1]?.caption;

    return `Image ${position} of ${count}${caption ? `. ${caption}` : ""}`;
  }
</script>

{#snippet arrow(by: -1 | 1, label: string, slot: string, path: string, side: string)}
  <div
    data-slot="ombra-chrome"
    class="pointer-events-none absolute inset-y-0 flex items-center {side}"
  >
    <button
      type="button"
      data-slot={slot}
      aria-label={label}
      disabled={!items[index + by]}
      class="pointer-events-auto inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full bg-(--ombra-surface)/40 text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30"
      onclick={() => {
        context.step(by);
      }}
    >
      {@render icon(path, "size-5 rtl:-scale-x-100")}
    </button>
  </div>
{/snippet}

{#snippet icon(path: string, size: string)}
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

<!-- The counter, arrows, caption and strip are the bench's own until they are parts (MAR-743). -->
<OmbraPortal>
  <OmbraBackdrop />
  <OmbraContent data-slot="ombra-viewer">
    <OmbraTitle class="sr-only">{active?.alt}</OmbraTitle>
    <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
      <div data-slot="ombra-chrome">
        <header
          class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]"
        >
          <span
            data-slot="ombra-counter"
            class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"
            >{index + 1} / {items.length}</span
          >
          <OmbraClose aria-label="Close">
            {@render icon("M5 5 L15 15 M15 5 L5 15", "size-5")}
          </OmbraClose>
        </header>
      </div>
      <div class="relative min-h-0 min-w-0 flex-1">
        <OmbraSlides aria-label="Photographs" {announce}>
          {#snippet children(at, itemId)}
            {const item = $derived(items[at])}
            {#if item}
              <OmbraSlide {itemId} aria-label="{at + 1} of {items.length}">
                <OmbraMedia
                  width={item.width}
                  height={item.height}
                  class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5"
                >
                  <img
                    data-slot="ombra-image"
                    data-active={at === index ? "true" : "false"}
                    sizes="100vw"
                    srcset={sharp.has(itemId) ? item.srcSet : undefined}
                    src={sharp.has(itemId) ? item.src : item.thumbSrc}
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
                </OmbraMedia>
              </OmbraSlide>
            {/if}
          {/snippet}
        </OmbraSlides>
        {@render arrow(-1, "Previous photo", "ombra-previous", "M12 4 L6 10 L12 16", "start-2")}
        {@render arrow(1, "Next photo", "ombra-next", "M8 4 L14 10 L8 16", "end-2")}
      </div>
      <div data-slot="ombra-chrome">
        <footer
          class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]"
        >
          <div
            data-slot="ombra-caption"
            class="mb-3 box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80 [@media(max-height:30rem)]:mb-0"
          >
            {active?.caption}
          </div>
          {#if items.length > 1}
            <SvelteStrip {items} {index} />
          {/if}
        </footer>
      </div>
    </div>
  </OmbraContent>
</OmbraPortal>
