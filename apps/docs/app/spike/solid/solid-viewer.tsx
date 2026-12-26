/** @jsxImportSource @solidjs/web */
import { OmbraBackdrop } from "@ombra/solid/ombra-backdrop";
import { OmbraCaption } from "@ombra/solid/ombra-caption";
import { OmbraChrome } from "@ombra/solid/ombra-chrome";
import { OmbraClose } from "@ombra/solid/ombra-close";
import { OmbraContent } from "@ombra/solid/ombra-content";
import { RootContext } from "@ombra/solid/ombra-context";
import { OmbraCounter } from "@ombra/solid/ombra-counter";
import { OmbraMedia } from "@ombra/solid/ombra-media";
import { OmbraNext } from "@ombra/solid/ombra-next";
import { OmbraPortal } from "@ombra/solid/ombra-portal";
import { OmbraPrevious } from "@ombra/solid/ombra-previous";
import { OmbraSlide } from "@ombra/solid/ombra-slide";
import { OmbraSlides } from "@ombra/solid/ombra-slides";
import { OmbraThumbnail } from "@ombra/solid/ombra-thumbnail";
import { OmbraThumbnails } from "@ombra/solid/ombra-thumbnails";
import { OmbraTitle } from "@ombra/solid/ombra-title";
import { OmbraVideo } from "@ombra/solid/ombra-video";
import { OmbraZoom } from "@ombra/solid/ombra-zoom";
import { OmbraZoomIn } from "@ombra/solid/ombra-zoom-in";
import { OmbraZoomOut } from "@ombra/solid/ombra-zoom-out";
import { OmbraZoomReset } from "@ombra/solid/ombra-zoom-reset";
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import { loadAhead } from "@useombra/core/load-window";
import { For, Show, createEffect, createMemo, createSignal, untrack, useContext } from "solid-js";

import type { SpikePhoto } from "../photos";

function Icon(props: { path: string; class?: string }) {
  return (
    <svg viewBox="0 0 20 20" class={["size-5", props.class]} aria-hidden="true">
      <path
        d={props.path}
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

export function SolidPlayMark(props: { class: string }) {
  return (
    <svg viewBox="0 0 24 24" class={props.class} aria-hidden="true">
      <path
        d="M8 6 L18 12 L8 18 Z"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="3"
        stroke-linejoin="round"
      />
    </svg>
  );
}

/** The gallery's viewer, from Ombra's parts: the controls, the caption and the thumbnail strip. */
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

  const announce = (itemId: string, position: number, count: number) => {
    const item = props.items.find(({ id }) => id === itemId);
    const slide = `${item?.video ? "Video" : "Image"} ${position} of ${count}`;

    return item?.caption ? `${slide}. ${item.caption}` : slide;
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
        {/* A video plays over its poster, which is what the morph flies. */}
        <Show when={slide.item.video}>
          {(sources) => (
            <OmbraVideo>
              <For each={sources()}>
                {(source) => <source src={source.src} type={source.type} />}
              </For>
            </OmbraVideo>
          )}
        </Show>
      </OmbraMedia>
    );
  }

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent data-slot="ombra-viewer">
        <OmbraTitle class="sr-only">{active()?.alt}</OmbraTitle>
        <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
          <OmbraChrome>
            <header class="flex touch-none items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
              <OmbraCounter class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums" />
              <div class="flex items-center gap-1">
                <OmbraZoomOut aria-label="Zoom out">
                  <Icon path="M4 10 H16" />
                </OmbraZoomOut>
                <OmbraZoomReset aria-label="Reset zoom">
                  <Icon path="M5 5 H15 V15 H5 Z" />
                </OmbraZoomReset>
                <OmbraZoomIn aria-label="Zoom in">
                  <Icon path="M10 4 V16 M4 10 H16" />
                </OmbraZoomIn>
                <OmbraClose aria-label="Close">
                  <Icon path="M5 5 L15 15 M15 5 L5 15" />
                </OmbraClose>
              </div>
            </header>
          </OmbraChrome>
          <div class="relative min-h-0 min-w-0 flex-1">
            <OmbraSlides aria-label="Photographs" announce={announce}>
              {(at, itemId) => (
                <Show when={props.items[at()]}>
                  {(item) => (
                    <OmbraSlide itemId={itemId} aria-label={`${at() + 1} of ${props.items.length}`}>
                      {/* A video slide does not zoom. */}
                      <Show
                        when={item().video}
                        fallback={
                          <OmbraZoom>
                            <Photo item={item()} active={at() === index()} />
                          </OmbraZoom>
                        }
                      >
                        <Photo item={item()} active={at() === index()} />
                      </Show>
                    </OmbraSlide>
                  )}
                </Show>
              )}
            </OmbraSlides>
            <OmbraChrome class="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-[max(0.5rem,env(safe-area-inset-left))] rtl:ps-[max(0.5rem,env(safe-area-inset-right))]">
              <OmbraPrevious
                aria-label="Previous photo"
                class="pointer-events-auto bg-(--ombra-surface)/40"
              >
                <Icon path="M12 4 L6 10 L12 16" class="rtl:-scale-x-100" />
              </OmbraPrevious>
            </OmbraChrome>
            <OmbraChrome class="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-[max(0.5rem,env(safe-area-inset-right))] rtl:pe-[max(0.5rem,env(safe-area-inset-left))]">
              <OmbraNext
                aria-label="Next photo"
                class="pointer-events-auto bg-(--ombra-surface)/40"
              >
                <Icon path="M8 4 L14 10 L8 16" class="rtl:-scale-x-100" />
              </OmbraNext>
            </OmbraChrome>
          </div>
          <OmbraChrome>
            <footer class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
              <OmbraCaption class="mb-3 [@media(max-height:30rem)]:mb-0">
                {active()?.caption}
              </OmbraCaption>
              <OmbraThumbnails aria-label="Thumbnails" class="[@media(max-height:30rem)]:hidden">
                <For each={props.items}>
                  {(item) => (
                    <OmbraThumbnail
                      itemId={item.id}
                      aria-label={item.video ? `Video: ${item.alt}` : item.alt}
                      class="relative"
                    >
                      <img
                        src={item.thumbSrc}
                        alt=""
                        class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
                      />
                      <Show when={item.video}>
                        <span
                          data-slot="ombra-video-marker"
                          aria-hidden="true"
                          class="pointer-events-none absolute bottom-0.5 left-0.5 flex size-4 items-center justify-center rounded-full bg-black/60 text-white"
                        >
                          <SolidPlayMark class="size-2.5" />
                        </span>
                      </Show>
                    </OmbraThumbnail>
                  )}
                </For>
              </OmbraThumbnails>
            </footer>
          </OmbraChrome>
        </div>
      </OmbraContent>
    </OmbraPortal>
  );
}
