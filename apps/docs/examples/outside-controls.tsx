"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useReducer } from "react";
import type { KeyboardEvent } from "react";

import { OmbraNext, OmbraPrevious } from "@/components/ombra/ombra-controls";
import {
  OmbraBackdrop,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

import { photos } from "./photos";

/** The page owns both values: the list selects, the shortcut opens and closes. */
type Viewer = { open: boolean; activeId: string | null };

type ViewerEvent =
  | { type: "photo-selected"; itemId: string }
  | { type: "shortcut-pressed" }
  | { type: "open-change-asked"; open: boolean }
  | { type: "active-change-asked"; itemId: string };

function viewerReducer(state: Viewer, event: ViewerEvent): Viewer {
  switch (event.type) {
    case "photo-selected":
    case "active-change-asked":
      return { ...state, activeId: event.itemId };
    case "shortcut-pressed":
      return { ...state, open: !state.open };
    case "open-change-asked":
      return { ...state, open: event.open };
  }
}

const itemIds = photos.map((photo) => photo.id);

const initialViewer: Viewer = { open: false, activeId: itemIds[0] ?? null };

/** A plain V. A V typed into a field, or with a modifier, belongs to something else. */
function isShortcut(event: KeyboardEvent): boolean {
  if (event.key.toLowerCase() !== "v") return false;

  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return false;

  const target = event.target instanceof Element ? event.target : null;

  return !target?.closest("input:not([type=radio]), textarea, select, [contenteditable]");
}

export function OutsideControls() {
  const [viewer, dispatch] = useReducer(viewerReducer, initialViewer);

  // A single-key shortcut listens only while focus is in the demo or its viewer, so it never
  // takes a V from the rest of the page.
  const onShortcut = (event: KeyboardEvent) => {
    if (isShortcut(event)) dispatch({ type: "shortcut-pressed" });
  };

  return (
    <OmbraRoot
      itemIds={itemIds}
      open={viewer.open}
      onOpenChange={(open) => dispatch({ type: "open-change-asked", open })}
      activeId={viewer.activeId}
      onActiveIdChange={(itemId) => dispatch({ type: "active-change-asked", itemId })}
    >
      <div onKeyDown={onShortcut} className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <fieldset className="flex shrink-0 flex-col gap-1 sm:w-40">
          <legend className="mb-2 text-sm font-medium">Selected photo</legend>
          {photos.map((photo) => (
            <label
              key={photo.id}
              className="flex items-center gap-2 rounded-md px-2 py-1 text-sm capitalize has-checked:bg-foreground/5"
            >
              <input
                type="radio"
                name="selected-photo"
                value={photo.id}
                checked={viewer.activeId === photo.id}
                onChange={() => dispatch({ type: "photo-selected", itemId: photo.id })}
              />
              {photo.id}
            </label>
          ))}
          <p className="mt-2 text-xs text-muted-foreground">
            With the list or a photo focused, press{" "}
            <kbd className="rounded border border-foreground/20 px-1 font-mono">V</kbd> to view the
            selected photo, and again to close it.
          </p>
        </fieldset>

        <div className="grid flex-1 grid-cols-2 gap-2">
          {photos.map((photo) => (
            <OmbraTrigger
              key={photo.id}
              itemId={photo.id}
              data-selected={viewer.activeId === photo.id}
              className="block aspect-[4/3] overflow-hidden rounded-md data-[selected=true]:ring-2 data-[selected=true]:ring-foreground data-[selected=true]:ring-offset-2 data-[selected=true]:ring-offset-background"
            >
              <img
                src={photo.thumbSrc}
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                className="size-full object-cover"
              />
            </OmbraTrigger>
          ))}
        </div>
      </div>

      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent aria-label="Photos" onKeyDown={onShortcut}>
          <header className="flex justify-end gap-1 p-3">
            <OmbraPrevious aria-label="Previous photo">
              <ChevronLeft aria-hidden="true" className="size-5" />
            </OmbraPrevious>
            <OmbraNext aria-label="Next photo">
              <ChevronRight aria-hidden="true" className="size-5" />
            </OmbraNext>
            <OmbraClose aria-label="Close">
              <X aria-hidden="true" className="size-5" />
            </OmbraClose>
          </header>
          <div className="min-h-0 flex-1 pb-3">
            <OmbraSlides>
              {photos.map((photo) => (
                <OmbraSlide key={photo.id} itemId={photo.id} aria-label={photo.alt}>
                  <OmbraMedia width={photo.width} height={photo.height}>
                    <img
                      src={photo.src}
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
          </div>
        </OmbraContent>
      </OmbraPortal>
    </OmbraRoot>
  );
}
