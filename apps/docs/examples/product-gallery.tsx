"use client";

import { useReducer } from "react";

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

  return { ...photo, frame: "1 / 1" };
}

type Variant = { id: string; label: string; items: readonly OmbraGalleryItem[] };

// Each variant is its own set of photos, built once so the gallery gets the same items back.
const water: Variant = {
  id: "water",
  label: "Water",
  items: ["shore", "boats", "falls", "dock"].map(landscape),
};

const peaks: Variant = {
  id: "peaks",
  label: "Peaks",
  items: ["night", "ridge", "valley", "meadow"].map(landscape),
};

const variants = [water, peaks];

type ProductState = { variant: Variant };

type ProductAction = { type: "variant-chosen"; variant: Variant };

function productReducer(state: ProductState, action: ProductAction): ProductState {
  switch (action.type) {
    case "variant-chosen":
      return state.variant === action.variant ? state : { variant: action.variant };
  }
}

export function ProductGallery() {
  const [{ variant }, send] = useReducer(productReducer, { variant: water });

  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {/* A new variant is a new set of items. The gallery moves to it like any other change. */}
      <OmbraGallery items={variant.items}>
        <ProductPhotos />
      </OmbraGallery>

      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-semibold">Postcard pack</h3>
          <p className="text-sm text-muted-foreground">Four cards on matte stock · €14</p>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Set</legend>
          <div className="flex gap-2">
            {variants.map((option) => (
              <label
                key={option.id}
                className="relative rounded-full border px-4 py-1.5 text-sm has-checked:border-foreground has-checked:bg-foreground has-checked:text-background"
              >
                <input
                  type="radio"
                  name="postcard-set"
                  value={option.id}
                  checked={variant === option}
                  onChange={() => send({ type: "variant-chosen", variant: option })}
                  // The radio covers its pill, so a press anywhere on it chooses the variant.
                  className="absolute inset-0 cursor-pointer appearance-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-sm leading-6 text-muted-foreground">
          Press a card to see it printed edge to edge, then pinch, double-tap or use the zoom
          buttons to check the detail.
        </p>
      </div>
    </div>
  );
}

/** A large first photo and the rest as a row of thumbnails under it, all of them triggers. */
function ProductPhotos() {
  const [first, ...rest] = useOmbraGalleryItems();

  return (
    <div className="flex flex-col gap-2">
      {first && (
        <OmbraGalleryTile
          item={first}
          sizes="(min-width: 640px) 26rem, 100vw"
          className="aspect-square"
        />
      )}
      <div className="grid grid-cols-3 gap-2">
        {rest.map((item) => (
          <OmbraGalleryTile
            key={item.id}
            item={item}
            sizes="(min-width: 640px) 9rem, 33vw"
            className="aspect-square"
          />
        ))}
      </div>
    </div>
  );
}
