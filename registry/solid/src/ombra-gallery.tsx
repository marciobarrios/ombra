/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import type { OmbraGalleryItem } from "@useombra/core/types";
import { cn } from "cn";
import { omit } from "solid-js";

import { GalleryItemsContext } from "./ombra-context";
import { OmbraGalleryGrid } from "./ombra-gallery-grid";
import { OmbraGalleryViewer } from "./ombra-gallery-viewer";
import { OmbraRoot } from "./ombra-root";
import type { OmbraRootProps } from "./ombra-root";

export type OmbraGalleryProps = Omit<
  OmbraRootProps,
  "children" | "defaultPayload" | "itemIds" | "onPayloadChange" | "payload"
> & {
  /** Each item's `id` is its stable identity: a reorder keeps the open photo open. */
  items: readonly OmbraGalleryItem[];
  /** Shows the thumbnail strip under the photo. Defaults to true. A single photo never has one. */
  thumbnails?: boolean;
  class?: string | undefined;
  /**
   * The triggers' layout. Defaults to `OmbraGalleryGrid`; pass `OmbraBento`, `OmbraMosaic` or
   * your own triggers. Layouts read the items with `useOmbraGalleryItems()`.
   */
  children?: JSX.Element;
};

/**
 * The default gallery: an optional recipe built only from Ombra's public parts. Copy it and edit
 * the JSX to move, replace or leave out any part.
 */
export function OmbraGallery(props: OmbraGalleryProps) {
  return (
    <OmbraRoot
      {...omit(props, "items", "thumbnails", "class", "children")}
      itemIds={props.items.map((item) => item.id)}
    >
      <GalleryItemsContext value={() => props.items}>
        <div data-slot="ombra-root" class={cn("text-foreground", props.class)}>
          {props.children ?? <OmbraGalleryGrid />}
          <OmbraGalleryViewer items={props.items} thumbnails={props.thumbnails ?? true} />
        </div>
      </GalleryItemsContext>
    </OmbraRoot>
  );
}
