/** @jsxImportSource @solidjs/web */
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import { loadAhead } from "@useombra/core/load-window";
import type { OmbraGalleryItem } from "@useombra/core/types";
import { For, Show, createEffect, createMemo, createSignal, untrack, useContext } from "solid-js";

import { OmbraBackdrop } from "./ombra-backdrop";
import { OmbraCaption } from "./ombra-caption";
import { OmbraChrome } from "./ombra-chrome";
import { OmbraClose } from "./ombra-close";
import { OmbraContent } from "./ombra-content";
import { RootContext } from "./ombra-context";
import { OmbraCounter } from "./ombra-counter";
import { OmbraIcon, OmbraPlayMark } from "./ombra-icon";
import { OmbraMedia } from "./ombra-media";
import { OmbraNext } from "./ombra-next";
import { OmbraPortal } from "./ombra-portal";
import { OmbraPrevious } from "./ombra-previous";
import { OmbraSlide } from "./ombra-slide";
import { OmbraSlides } from "./ombra-slides";
import { OmbraThumbnail } from "./ombra-thumbnail";
import { OmbraThumbnails } from "./ombra-thumbnails";
import { OmbraTitle } from "./ombra-title";
import { OmbraVideo } from "./ombra-video";
import { OmbraZoom } from "./ombra-zoom";
import { OmbraZoomIn } from "./ombra-zoom-in";
import { OmbraZoomOut } from "./ombra-zoom-out";
import { OmbraZoomReset } from "./ombra-zoom-reset";

/** One photo or video. It shows the thumbnail until the full-size file has decoded. */
function GalleryMedia(props: { item: OmbraGalleryItem; active: boolean; decoded: boolean }) {
  return (
    <OmbraMedia
      width={props.item.width}
      height={props.item.height}
      class="group/media rounded-[6px] outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10 data-[status=error]:bg-(--ombra-ink)/5"
    >
      <img
        data-slot="ombra-image"
        data-active={props.active ? "true" : "false"}
        sizes="100vw"
        srcset={props.decoded ? props.item.srcSet : undefined}
        src={props.decoded ? props.item.src : props.item.thumbSrc}
        alt={props.active ? props.item.alt : ""}
        fetchpriority={props.active ? "high" : "low"}
        width={props.item.width}
        height={props.item.height}
        draggable="false"
        class="rounded-[inherit] group-data-[status=error]/media:opacity-0"
      />
      {/* A failed photo keeps its box, and the viewer stays usable around it. */}
      <span
        data-slot="ombra-media-fallback"
        class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"
      >
        This photo could not load.
      </span>
      {/* A video plays over its poster, which is what the morph flies. */}
      <Show when={props.item.video}>
        {(sources) => (
          <OmbraVideo>
            <For each={sources()} keyed={(source) => source.src}>
              {(source) => <source src={source().src} type={source().type} />}
            </For>
          </OmbraVideo>
        )}
      </Show>
    </OmbraMedia>
  );
}

/**
 * The viewer of `OmbraGallery`, inside its root: every photo or video, the controls, the caption
 * and the thumbnail strip.
 */
export function OmbraGalleryViewer(props: {
  items: readonly OmbraGalleryItem[];
  thumbnails: boolean;
}) {
  const context = useContext(RootContext);
  const index = createMemo(() => Math.max(0, activeIndex(context.gallery)));
  const viewing = createMemo(() => isOpen(context.gallery));
  const active = () => props.items[index()];

  // Photos whose full-size source has decoded, so the slide can drop its thumbnail. They stay, so
  // changing selection never downgrades an outgoing photo.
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
    const item = props.items.find((candidate) => candidate.id === itemId);
    const slide = `${item?.video ? "Video" : "Image"} ${position} of ${count}`;

    return item?.caption ? `${slide}. ${item.caption}` : slide;
  };

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent data-slot="ombra-viewer">
        <OmbraTitle class="sr-only">{active()?.alt || active()?.caption || "Photo"}</OmbraTitle>
        <div data-slot="ombra-sheet" class="flex min-h-0 min-w-0 flex-1 flex-col">
          <OmbraChrome>
            <header class="flex touch-none flex-col gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
              <div class="flex items-start justify-between gap-3">
                <div class="flex min-w-0 flex-col items-start gap-2">
                  <OmbraCounter class="font-mono text-xs tracking-wide whitespace-nowrap text-(--ombra-ink)/80 tabular-nums" />
                </div>
                <div class="flex items-center gap-1">
                  <OmbraZoomOut aria-label="Zoom out">
                    <OmbraIcon path="M4 10 H16" />
                  </OmbraZoomOut>
                  <OmbraZoomReset aria-label="Reset zoom">
                    <svg viewBox="0 0 20 20" class="size-5" aria-hidden="true">
                      <rect
                        x="5"
                        y="5"
                        width="10"
                        height="10"
                        rx="1.5"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.6"
                      />
                    </svg>
                  </OmbraZoomReset>
                  <OmbraZoomIn aria-label="Zoom in">
                    <OmbraIcon path="M10 4 V16 M4 10 H16" />
                  </OmbraZoomIn>
                  <OmbraClose aria-label="Close">
                    <OmbraIcon path="M5 5 L15 15 M15 5 L5 15" />
                  </OmbraClose>
                </div>
              </div>
            </header>
          </OmbraChrome>

          <div class="relative min-h-0 min-w-0 flex-1">
            {/* Only the slides near view are rendered, from their index (MAR-581). */}
            <OmbraSlides aria-label="Photographs" announce={announce}>
              {(at, itemId) => (
                <Show when={props.items[at()]}>
                  {(item) => (
                    <OmbraSlide itemId={itemId} aria-label={`${at() + 1} of ${props.items.length}`}>
                      {/* A video slide does not zoom. Read `item()` in the prop, so a rebuilt list
                          updates the photo in place. */}
                      <Show
                        when={item().video}
                        fallback={
                          <OmbraZoom>
                            <GalleryMedia
                              item={item()}
                              active={at() === index()}
                              decoded={sharp().has(itemId)}
                            />
                          </OmbraZoom>
                        }
                      >
                        <GalleryMedia
                          item={item()}
                          active={at() === index()}
                          decoded={sharp().has(itemId)}
                        />
                      </Show>
                    </OmbraSlide>
                  )}
                </Show>
              )}
            </OmbraSlides>
            <OmbraChrome class="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-[max(0.5rem,env(safe-area-inset-left))] rtl:ps-[max(0.5rem,env(safe-area-inset-right))]">
              <div data-slot="ombra-nav" class="flex">
                {/* Right to left, previous points right and next points left. */}
                <OmbraPrevious
                  aria-label="Previous photo"
                  class="pointer-events-auto bg-(--ombra-surface)/40"
                >
                  <OmbraIcon path="M12 4 L6 10 L12 16" class="rtl:-scale-x-100" />
                </OmbraPrevious>
              </div>
            </OmbraChrome>
            <OmbraChrome class="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-[max(0.5rem,env(safe-area-inset-right))] rtl:pe-[max(0.5rem,env(safe-area-inset-left))]">
              <div data-slot="ombra-nav" class="flex">
                <OmbraNext
                  aria-label="Next photo"
                  class="pointer-events-auto bg-(--ombra-surface)/40"
                >
                  <OmbraIcon path="M8 4 L14 10 L8 16" class="rtl:-scale-x-100" />
                </OmbraNext>
              </div>
            </OmbraChrome>
          </div>

          <OmbraChrome>
            <footer class="pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
              <OmbraCaption class="mb-3 [@media(max-height:30rem)]:mb-0">
                {active()?.caption}
              </OmbraCaption>
              <Show when={props.thumbnails}>
                {/* A short landscape phone needs the height for the photo; the arrows still navigate. */}
                <OmbraThumbnails aria-label="Thumbnails" class="[@media(max-height:30rem)]:hidden">
                  <For each={props.items} keyed={(item) => item.id}>
                    {(item) => (
                      <OmbraThumbnail
                        itemId={item().id}
                        aria-label={item().video ? `Video: ${item().alt}` : item().alt}
                        class="relative"
                      >
                        {/* The grid's source, so the strip costs no extra request. */}
                        <img
                          src={item().thumbSrc}
                          alt=""
                          class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
                        />
                        {/* A small play mark, so a video reads as one at a glance. */}
                        <Show when={item().video}>
                          <span
                            data-slot="ombra-video-marker"
                            aria-hidden="true"
                            class="pointer-events-none absolute bottom-0.5 left-0.5 flex size-4 items-center justify-center rounded-full bg-black/60 text-white"
                          >
                            <OmbraPlayMark class="size-2.5" />
                          </span>
                        </Show>
                      </OmbraThumbnail>
                    )}
                  </For>
                </OmbraThumbnails>
              </Show>
            </footer>
          </OmbraChrome>
        </div>
      </OmbraContent>
    </OmbraPortal>
  );
}
