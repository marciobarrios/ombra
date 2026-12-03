"use client";

import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { useReducer } from "react";

import {
  OmbraCounter,
  OmbraNext,
  OmbraPrevious,
  OmbraThumbnail,
  OmbraThumbnails,
} from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraChrome,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

import { landscapes } from "./landscapes";

/** The listing shows three photos. The other nine have no tile on the page. */
const tiles = landscapes.slice(0, 3);
const itemIds = landscapes.map((photo) => photo.id);
const firstId = itemIds[0] ?? null;

type Viewer = { open: boolean; activeId: string | null };

type ViewerEvent =
  | { type: "view-all-pressed" }
  | { type: "open-change-asked"; open: boolean }
  | { type: "active-change-asked"; itemId: string };

function viewerReducer(state: Viewer, event: ViewerEvent): Viewer {
  switch (event.type) {
    case "view-all-pressed":
      // The button is not a trigger, so it names the photo the viewer starts on.
      return { open: true, activeId: firstId };
    case "open-change-asked":
      return { ...state, open: event.open };
    case "active-change-asked":
      return { ...state, activeId: event.itemId };
  }
}

const initialViewer: Viewer = { open: false, activeId: firstId };

export function ViewAllPhotos() {
  const [viewer, dispatch] = useReducer(viewerReducer, initialViewer);

  return (
    <OmbraRoot
      itemIds={itemIds}
      open={viewer.open}
      onOpenChange={(open) => dispatch({ type: "open-change-asked", open })}
      activeId={viewer.activeId}
      onActiveIdChange={(itemId) => dispatch({ type: "active-change-asked", itemId })}
    >
      <div className="relative grid aspect-[3/2] grid-cols-3 grid-rows-2 gap-1.5 sm:aspect-[2/1]">
        {tiles.map((photo, index) => (
          <OmbraTrigger
            key={photo.id}
            itemId={photo.id}
            className={`block overflow-hidden rounded-md ${index === 0 ? "col-span-2 row-span-2" : ""}`}
          >
            <img
              src={photo.thumbSrc}
              srcSet={photo.srcSet}
              sizes={
                index === 0 ? "(min-width: 640px) 32rem, 66vw" : "(min-width: 640px) 16rem, 33vw"
              }
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              className="size-full object-cover"
            />
          </OmbraTrigger>
        ))}
        <button
          type="button"
          onClick={() => dispatch({ type: "view-all-pressed" })}
          className="absolute right-3 bottom-3 flex items-center gap-2 rounded-md bg-background/90 px-3 py-1.5 text-sm font-medium shadow-sm hover:bg-background"
        >
          <Images aria-hidden="true" className="size-4" />
          View all {landscapes.length} photos
        </button>
      </div>

      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent aria-label="All photos" className="p-0">
          <div data-slot="ombra-sheet" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <OmbraChrome>
              <header className="flex items-center justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-3 pl-[max(1rem,env(safe-area-inset-left))]">
                <OmbraCounter className="font-mono text-xs text-(--ombra-ink)/70 tabular-nums" />
                <OmbraClose aria-label="Close">
                  <X aria-hidden="true" className="size-5" />
                </OmbraClose>
              </header>
            </OmbraChrome>

            <div className="relative min-h-0 flex-1">
              <OmbraSlides aria-label="All photos">
                {landscapes.map((photo) => (
                  <OmbraSlide key={photo.id} itemId={photo.id} aria-label={photo.alt}>
                    <OmbraMedia width={photo.width} height={photo.height}>
                      <img
                        src={photo.src}
                        srcSet={photo.srcSet}
                        sizes="100vw"
                        alt=""
                        width={photo.width}
                        height={photo.height}
                        draggable={false}
                        className="rounded-[6px]"
                      />
                    </OmbraMedia>
                  </OmbraSlide>
                ))}
              </OmbraSlides>
              <OmbraChrome className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-[max(0.5rem,env(safe-area-inset-left))]">
                <OmbraPrevious
                  aria-label="Previous photo"
                  className="pointer-events-auto bg-(--ombra-surface)/40"
                >
                  <ChevronLeft aria-hidden="true" className="size-5" />
                </OmbraPrevious>
              </OmbraChrome>
              <OmbraChrome className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-[max(0.5rem,env(safe-area-inset-right))]">
                <OmbraNext
                  aria-label="Next photo"
                  className="pointer-events-auto bg-(--ombra-surface)/40"
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                </OmbraNext>
              </OmbraChrome>
            </div>

            <OmbraChrome>
              <footer className="pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
                <OmbraThumbnails aria-label="Thumbnails">
                  {landscapes.map((photo) => (
                    <OmbraThumbnail key={photo.id} itemId={photo.id} aria-label={photo.alt}>
                      <img
                        src={photo.thumbSrc}
                        alt=""
                        className="size-full rounded-md object-cover"
                      />
                    </OmbraThumbnail>
                  ))}
                </OmbraThumbnails>
              </footer>
            </OmbraChrome>
          </div>
        </OmbraContent>
      </OmbraPortal>
    </OmbraRoot>
  );
}
