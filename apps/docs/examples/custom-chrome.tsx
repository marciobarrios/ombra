"use client";

import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";

import { OmbraCounter, OmbraNext, OmbraPrevious } from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraChrome,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
  OmbraTitle,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot, useOmbraState } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";
import { OmbraZoom, OmbraZoomIn, OmbraZoomOut } from "@/components/ombra/ombra-zoom";

import { landscapes } from "./landscapes";

const title = "Lakes and ridges";

export function CustomChrome() {
  return (
    <OmbraRoot itemIds={landscapes.map((photo) => photo.id)}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {landscapes.map((photo) => (
          <OmbraTrigger
            key={photo.id}
            itemId={photo.id}
            className="block aspect-[4/3] overflow-hidden rounded-md"
          >
            <img
              src={photo.thumbSrc}
              srcSet={photo.srcSet}
              sizes="(min-width: 640px) 33vw, 50vw"
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              className="size-full object-cover"
            />
          </OmbraTrigger>
        ))}
      </div>
      <Viewer />
    </OmbraRoot>
  );
}

const button = "rounded-full p-2 disabled:opacity-40";

/** A child of the root, so it can name the photo on screen. */
function Viewer() {
  const { index } = useOmbraState();
  const active = landscapes[Math.max(0, index)];

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent className="p-0">
        <div data-slot="ombra-sheet" className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* The header only reads: the album's title and where you are in it. */}
          <OmbraChrome>
            <header className="flex items-baseline justify-between gap-3 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-3 pl-[max(1rem,env(safe-area-inset-left))]">
              <OmbraTitle className="truncate text-base font-medium">{title}</OmbraTitle>
              <OmbraCounter className="shrink-0 font-mono text-xs text-(--ombra-ink)/70 tabular-nums">
                {({ position, count }) => `${position} / ${count}`}
              </OmbraCounter>
            </header>
          </OmbraChrome>

          <div className="min-h-0 flex-1">
            <OmbraSlides aria-label={title}>
              {landscapes.map((photo, photoIndex) => (
                <OmbraSlide
                  key={photo.id}
                  itemId={photo.id}
                  aria-label={`${photoIndex + 1} of ${landscapes.length}`}
                >
                  <OmbraZoom>
                    <OmbraMedia width={photo.width} height={photo.height}>
                      <img
                        src={photo.src}
                        srcSet={photo.srcSet}
                        sizes="100vw"
                        alt={photo.id === active?.id ? photo.alt : ""}
                        width={photo.width}
                        height={photo.height}
                        draggable={false}
                        className="rounded-[6px]"
                        fetchPriority={photo.id === active?.id ? "high" : "low"}
                      />
                    </OmbraMedia>
                  </OmbraZoom>
                </OmbraSlide>
              ))}
            </OmbraSlides>
          </div>

          {/* Every control in one pill at the bottom, within reach of a thumb. No strip. */}
          <OmbraChrome className="flex justify-center pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-1 rounded-full bg-(--ombra-ink)/10 p-1">
              <OmbraPrevious aria-label="Previous photo" className={button}>
                <ChevronLeft aria-hidden="true" className="size-5" />
              </OmbraPrevious>
              <OmbraZoomOut aria-label="Zoom out" className={button}>
                <Minus aria-hidden="true" className="size-5" />
              </OmbraZoomOut>
              <OmbraZoomIn aria-label="Zoom in" className={button}>
                <Plus aria-hidden="true" className="size-5" />
              </OmbraZoomIn>
              <OmbraNext aria-label="Next photo" className={button}>
                <ChevronRight aria-hidden="true" className="size-5" />
              </OmbraNext>
              <OmbraClose aria-label="Close" className={button}>
                <X aria-hidden="true" className="size-5" />
              </OmbraClose>
            </div>
          </OmbraChrome>
        </div>
      </OmbraContent>
    </OmbraPortal>
  );
}
