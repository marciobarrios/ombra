/** @jsxImportSource @solidjs/web */
import { cn } from "cn";
import { For, createMemo } from "solid-js";

import { MASONRY_GRID, frameRatio, masonryClasses } from "../../ombra/gallery-layout";
import { useOmbraGalleryItems } from "./ombra-context";
import { OmbraGalleryTile } from "./ombra-gallery-tile";

/**
 * The default layout: columns of equal width, each tile in its item's `frame`, stacked without
 * gaps. Each photo goes to the shortest column, so Tab and the viewer's slides follow the item
 * order. Give each item a `frame` of its `width / height` for an uncropped masonry.
 */
export function OmbraGalleryGrid(props: { class?: string | undefined }) {
  const items = useOmbraGalleryItems();
  const tiles = createMemo(() => masonryClasses(items().map((item) => frameRatio(item.frame))));

  return (
    <div data-slot="ombra-gallery-grid" class={cn(MASONRY_GRID, props.class)}>
      <For each={items()} keyed={(item) => item.id}>
        {(item, index) => (
          <OmbraGalleryTile
            item={item()}
            sizes="(min-width: 768px) 33vw, 50vw"
            class={tiles()[index()]}
          />
        )}
      </For>
    </div>
  );
}
