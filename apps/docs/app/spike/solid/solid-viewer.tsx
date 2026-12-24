/** @jsxImportSource @solidjs/web */
import { OmbraBackdrop } from "@ombra/solid/ombra-backdrop";
import { OmbraClose } from "@ombra/solid/ombra-close";
import { OmbraContent } from "@ombra/solid/ombra-content";
import { RootContext } from "@ombra/solid/ombra-context";
import { OmbraMedia } from "@ombra/solid/ombra-media";
import { OmbraPortal } from "@ombra/solid/ombra-portal";
import { OmbraSlide } from "@ombra/solid/ombra-slide";
import { OmbraSlides } from "@ombra/solid/ombra-slides";
import { OmbraTitle } from "@ombra/solid/ombra-title";
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import { loadAhead } from "@useombra/core/load-window";
import { For, Show, createEffect, createMemo, createSignal, untrack, useContext } from "solid-js";

import type { SpikePhoto } from "../photos";
import { SolidStrip } from "./solid-strip";

const ARROWS = [
  {
    by: -1,
    label: "Previous photo",
    slot: "ombra-previous",
    path: "M12 4 L6 10 L12 16",
    side: "start-2",
  },
  { by: 1, label: "Next photo", slot: "ombra-next", path: "M8 4 L14 10 L8 16", side: "end-2" },
] as const;

/** The counter, arrows, caption and strip are the bench's own until they are Ombra parts. */
export function SolidViewer(props: { items: readonly SpikePhoto[] }) {
  const context = useContext(RootContext);
  const index = createMemo(() => Math.max(0, activeIndex(context.gallery)));
  const viewing = createMemo(() => isOpen(context.gallery));
  const active = () => props.items[index()];

  // Photos whose full-size file can paint.
  const [sharp, setSharp] = createSignal<ReadonlySet<string>>(new Set());

  createEffect(
    () => [viewing(), index(), props.items] as const,
    ([open, at, items]) => {
      if (!open) return;

      return loadAhead(
        items,
        at,
        (itemId) => untrack(() => sharp().has(itemId)),
        (itemId) => {
          setSharp((loaded) => new Set([...loaded, itemId]));
        },
      );
    },
  );

  const announce = (_itemId: string, position: number, count: number) => {
    const caption = props.items[position - 1]?.caption;

    return `Image ${position} of ${count}${caption ? `. ${caption}` : ""}`;
  };

  function Photo(slide: { item: SpikePhoto; active: boolean }) {
    const loaded = () => sharp().has(slide.item.id);

    return (
      <OmbraMedia
        width={slide.item.width}
        height={slide.item.height}
        class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5"
      >
        <img
          data-slot="ombra-image"
          data-active={slide.active ? "true" : "false"}
          sizes="100vw"
          srcset={loaded() ? slide.item.srcSet : undefined}
          src={loaded() ? slide.item.src : slide.item.thumbSrc}
          alt={slide.active ? slide.item.alt : ""}
          fetchpriority={slide.active ? "high" : "low"}
          width={slide.item.width}
          height={slide.item.height}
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
    );
  }

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent data-slot="ombra-viewer">
        <OmbraTitle class="sr-only">{active()?.alt}</OmbraTitle>
        <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
          <div data-slot="ombra-chrome">
            <header class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
              <span
                data-slot="ombra-counter"
                class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums"
              >
                {`${index() + 1} / ${props.items.length}`}
              </span>
              <OmbraClose aria-label="Close">
                <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
                  <path
                    d="M5 5 L15 15 M15 5 L5 15"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </OmbraClose>
            </header>
          </div>
          <div class="relative min-h-0 min-w-0 flex-1">
            <OmbraSlides aria-label="Photographs" announce={announce}>
              {(at, itemId) => (
                <Show when={props.items[at()]}>
                  {(item) => (
                    <OmbraSlide itemId={itemId} aria-label={`${at() + 1} of ${props.items.length}`}>
                      <Photo item={item()} active={at() === index()} />
                    </OmbraSlide>
                  )}
                </Show>
              )}
            </OmbraSlides>
            <For each={ARROWS}>
              {(arrow) => (
                <div
                  data-slot="ombra-chrome"
                  class={["pointer-events-none absolute inset-y-0 flex items-center", arrow.side]}
                >
                  <button
                    type="button"
                    data-slot={arrow.slot}
                    aria-label={arrow.label}
                    disabled={!props.items[index() + arrow.by]}
                    class="pointer-events-auto inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full bg-(--ombra-surface)/40 text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30"
                    onClick={() => {
                      context.step(arrow.by);
                    }}
                  >
                    <svg viewBox="0 0 20 20" class="size-5 rtl:-scale-x-100" aria-hidden="true">
                      <path
                        d={arrow.path}
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.6"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              )}
            </For>
          </div>
          <div data-slot="ombra-chrome">
            <footer class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
              <div
                data-slot="ombra-caption"
                class="mb-3 box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80 [@media(max-height:30rem)]:mb-0"
              >
                {active()?.caption}
              </div>
              <Show when={props.items.length > 1}>
                <SolidStrip items={props.items} index={index()} />
              </Show>
            </footer>
          </div>
        </div>
      </OmbraContent>
    </OmbraPortal>
  );
}
