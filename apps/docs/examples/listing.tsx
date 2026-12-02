"use client";

import { useId, useReducer } from "react";

import {
  OmbraGallery,
  OmbraGalleryTile,
  useOmbraGalleryItems,
} from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";

import { landscapes } from "./landscapes";

function landscape(id: string): OmbraGalleryItem {
  const photo = landscapes.find((entry) => entry.id === id);

  if (!photo) throw new Error(`No landscape with the ID ${id}`);

  return { ...photo, frame: `${photo.width} / ${photo.height}` };
}

// The hero first, then the rest of the listing's photos.
const items = ["dock", "boats", "shore", "fog", "forest", "valley", "meadow", "night"].map(
  landscape,
);

export function Listing() {
  return (
    <OmbraGallery items={items}>
      <ListingPhotos />
    </OmbraGallery>
  );
}

type GridState = { expanded: boolean };

type GridAction = { type: "show-all-pressed" } | { type: "show-fewer-pressed" };

function gridReducer(state: GridState, action: GridAction): GridState {
  switch (action.type) {
    case "show-all-pressed":
      return state.expanded ? state : { expanded: true };
    case "show-fewer-pressed":
      return state.expanded ? { expanded: false } : state;
  }
}

/** A large hero, and a button that shows every other photo in a grid under it. */
function ListingPhotos() {
  const [hero, ...rest] = useOmbraGalleryItems();
  const [{ expanded }, send] = useReducer(gridReducer, { expanded: false });
  const gridId = useId();

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="text-lg font-semibold">Cabin by the lake</h3>
        <p className="text-sm text-muted-foreground">Sleeps 4 · 2 bedrooms · wood stove</p>
      </div>

      {/* The button sits beside the hero, never inside it: a trigger holds only its photo. */}
      <div className="relative">
        {hero && (
          <OmbraGalleryTile
            item={hero}
            sizes="(min-width: 640px) 42rem, 100vw"
            className="aspect-[16/9] w-full"
          />
        )}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={gridId}
          onClick={() => send({ type: expanded ? "show-fewer-pressed" : "show-all-pressed" })}
          className="absolute right-3 bottom-3 rounded-md bg-background/90 px-3 py-1.5 text-sm font-medium text-foreground shadow-sm ring-1 ring-foreground/10 backdrop-blur focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {expanded ? "Show fewer photos" : `Show all ${items.length} photos`}
        </button>
      </div>

      <div id={gridId} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {expanded &&
          rest.map((item) => (
            <OmbraGalleryTile
              key={item.id}
              item={item}
              sizes="(min-width: 640px) 14rem, 50vw"
              className="aspect-[4/3]"
            />
          ))}
      </div>
    </div>
  );
}
