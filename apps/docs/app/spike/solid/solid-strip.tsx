/** @jsxImportSource @solidjs/web */
import { RootContext } from "@ombra/solid/ombra-context";
import { createThumbnailStrip } from "@useombra/core/thumbnail-strip";
import { For, Show, createEffect, createSignal, onSettled, useContext } from "solid-js";

import type { SpikePhoto } from "../photos";

export function SolidStrip(props: { items: readonly SpikePhoto[]; index: number }) {
  const context = useContext(RootContext);
  const [overflowing, setOverflowing] = createSignal(false);
  const [ready, setReady] = createSignal(false);
  let strip!: HTMLElement;
  let row!: HTMLDivElement;

  const controller = createThumbnailStrip(setOverflowing);

  // After the open's first frame, which does as little as it can (MAR-599).
  onSettled(() => {
    let stop: (() => void) | undefined;

    const opening = setTimeout(() => {
      stop = controller.bind(strip, row);
      setReady(true);
    });

    return () => {
      clearTimeout(opening);
      stop?.();
    };
  });

  createEffect(
    () => [props.index, overflowing(), ready(), context.gallery.phase, context.reduced] as const,
    ([, , , , reduced]) => {
      controller.centre(reduced ? "auto" : "smooth");
    },
  );

  function Thumbnail(tile: { item: SpikePhoto; active: boolean }) {
    // Only a thumbnail near the strip's view and the active one hold an image.
    const [near, setNear] = createSignal(false);
    let button!: HTMLButtonElement;

    onSettled(() => controller.watch(button, setNear));

    return (
      <button
        ref={(node) => {
          button = node;
        }}
        type="button"
        data-slot="ombra-thumbnail"
        data-active={tile.active ? "true" : "false"}
        aria-current={tile.active ? "true" : undefined}
        aria-label={tile.item.alt}
        class="relative size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100"
        onClick={() => {
          context.goTo(tile.item.id);
        }}
      >
        <Show when={tile.active || near()}>
          <img
            src={tile.item.thumbSrc}
            alt=""
            class="h-full w-full rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-(--ombra-ink)/10"
          />
        </Show>
      </button>
    );
  }

  return (
    <nav
      ref={(node) => {
        strip = node;
      }}
      data-slot="ombra-thumbnails"
      data-overflowing={overflowing() ? "true" : "false"}
      aria-label="Thumbnails"
      class="touch-pan-x overflow-x-auto overflow-y-hidden py-1 [scroll-timeline:--ombra-strip_inline] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-[overflowing=true]:snap-x data-[overflowing=true]:snap-mandatory [@media(max-height:30rem)]:hidden"
    >
      <div
        ref={(node) => {
          row = node;
        }}
        data-slot="ombra-thumbnails-row"
        class="mx-auto flex w-max gap-2 px-1 in-data-[overflowing=true]:px-[max(0.25rem,calc(50%-1.375rem))]"
      >
        <For each={props.items}>
          {(item, at) => <Thumbnail item={item} active={at() === props.index} />}
        </For>
      </div>
    </nav>
  );
}
