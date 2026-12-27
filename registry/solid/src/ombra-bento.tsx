/** @jsxImportSource @solidjs/web */
import { activeIndex } from "@useombra/core/gallery-state";
import { cn } from "cn";
import { For, Show, createMemo, useContext } from "solid-js";

import { bentoLayout, overflowIndex } from "../../ombra/gallery-layout";
import { RootContext, useOmbraGalleryItems } from "./ombra-context";
import { OmbraGalleryTile } from "./ombra-gallery-tile";

export type OmbraBentoProps = {
  /** The most tiles to show, the overflow tile included: 1 to 5. Defaults to 5. */
  max?: number;
  /** The overflow tile's accessible name. Defaults to "N more photos". */
  overflowLabel?: (hidden: number) => string;
  class?: string | undefined;
};

// One template per tile count. Tile n takes the nth area letter, so a replacement template
// names its areas a, b, c, d and e. Classes rather than inline styles, so a strict style CSP
// keeps the layout.
const AREAS = [
  "[grid-area:a]",
  "[grid-area:b]",
  "[grid-area:c]",
  "[grid-area:d]",
  "[grid-area:e]",
] as const;

const TEMPLATES = [
  "",
  "grid-cols-1 grid-rows-1 [grid-template-areas:'a']",
  "grid-cols-2 grid-rows-1 [grid-template-areas:'a_b']",
  "grid-cols-[2fr_1fr] grid-rows-2 [grid-template-areas:'a_b'_'a_c']",
  "grid-cols-3 grid-rows-[2fr_1fr] [grid-template-areas:'a_a_a'_'b_c_d']",
  "grid-cols-6 grid-rows-[3fr_2fr] [grid-template-areas:'a_a_a_b_b_b'_'c_c_d_d_e_e']",
] as const;

/**
 * A bento layout for `OmbraGallery`: one large photo and smaller ones around it, with a "+N" tile
 * when the photos outnumber the tiles. Copy it and edit the templates to change the shape.
 */
export function OmbraBento(props: OmbraBentoProps) {
  const items = useOmbraGalleryItems();
  const context = useContext(RootContext);
  const closed = () => context.gallery.phase === "closed";
  const layout = createMemo(() => bentoLayout(items().length, props.max));

  const overflow = () => {
    const { regular, hidden } = layout();

    if (hidden === 0) return;

    const openIndex = closed() ? -1 : activeIndex(context.gallery);

    return items()[overflowIndex(openIndex, regular, items().length)];
  };

  return (
    <Show when={layout().tiles > 0}>
      <div
        data-slot="ombra-bento"
        data-tiles={layout().tiles}
        class={cn(
          "grid aspect-[4/3] gap-1.5 md:aspect-[16/9]",
          TEMPLATES[layout().tiles],
          props.class,
        )}
      >
        <For each={items().slice(0, layout().regular)} keyed={(item) => item.id}>
          {(item, position) => (
            <OmbraGalleryTile
              item={item()}
              sizes={
                position() === 0
                  ? "(min-width: 768px) 50vw, 100vw"
                  : "(min-width: 768px) 25vw, 50vw"
              }
              class={AREAS[position()]}
            />
          )}
        </For>
        <Show when={overflow()}>
          {(item) => (
            <OmbraGalleryTile
              item={item()}
              sizes="(min-width: 768px) 25vw, 50vw"
              aria-label={
                props.overflowLabel?.(layout().hidden) ?? `${layout().hidden} more photos`
              }
              data-overflow=""
              class={AREAS[layout().tiles - 1]}
            >
              {/* Hidden while the viewer is open, so the close lands on the bare photo and the
                  count fades back in after it. */}
              <span
                aria-hidden="true"
                data-slot="ombra-bento-count"
                class={cn(
                  "absolute inset-0 grid place-items-center rounded-[inherit] bg-black/50 text-2xl font-medium text-white tabular-nums transition-opacity duration-200 motion-reduce:transition-none",
                  !closed() && "opacity-0",
                )}
              >
                {`+${layout().hidden}`}
              </span>
            </OmbraGalleryTile>
          )}
        </Show>
      </div>
    </Show>
  );
}
