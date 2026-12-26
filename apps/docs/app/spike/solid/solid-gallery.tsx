/** @jsxImportSource @solidjs/web */
import { OmbraRoot } from "@ombra/solid/ombra-root";
import type { OmbraRootProps } from "@ombra/solid/ombra-root";
import { OmbraTrigger } from "@ombra/solid/ombra-trigger";
import { formatDuration } from "@useombra/core/video-playback";
import { For, Show, createMemo, createSignal, omit } from "solid-js";

// Plain class strings with no import of their own, kept in the registry for Tailwind to find.
import {
  MASONRY_GRID,
  frameRatio,
  masonryClasses,
} from "../../../../../registry/ombra/gallery-layout";
import type { SpikePhoto } from "../photos";
import { SolidPlayMark, SolidViewer } from "./solid-viewer";

function Tile(props: { item: SpikePhoto; class: string | undefined }) {
  // A video's poster and badge share a box, so the morph hides both while it flies.
  const [poster, setPoster] = createSignal<HTMLElement | null>(null, { ownedWrite: true });

  const clock = () =>
    props.item.duration === undefined ? null : formatDuration(props.item.duration);

  const name = () => [`Play video: ${props.item.alt}`, clock()].filter(Boolean).join(", ");

  const image = () => (
    <img
      sizes="(min-width: 768px) 33vw, 50vw"
      srcset={props.item.srcSet}
      src={props.item.thumbSrc}
      alt={props.item.alt}
      width={props.item.width}
      height={props.item.height}
      class="h-full w-full rounded-[inherit] object-cover"
    />
  );

  return (
    <OmbraTrigger
      itemId={props.item.id}
      mediaRef={poster()}
      aria-label={props.item.video ? name() : undefined}
      class={[
        "block min-w-0 overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        props.class,
      ]}
    >
      <Show when={props.item.video} fallback={image()}>
        <span ref={setPoster} class="relative block h-full w-full rounded-[inherit]">
          {image()}
          <span
            data-slot="ombra-play-badge"
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span class="flex size-11 items-center justify-center rounded-full bg-white/90 text-neutral-900">
              <SolidPlayMark class="size-6" />
            </span>
          </span>
          <Show when={clock()}>
            <span
              data-slot="ombra-video-duration"
              class="pointer-events-none absolute right-1.5 bottom-1.5 rounded-[4px] bg-black/60 px-1.5 py-0.5 font-mono text-[11px] leading-none text-white"
            >
              {clock()}
            </span>
          </Show>
        </span>
      </Show>
    </OmbraTrigger>
  );
}

/** A gallery with every part. It takes the root's props, so a parent can control it. */
export function SolidGallery(
  props: Omit<OmbraRootProps, "children" | "itemIds"> & { items: readonly SpikePhoto[] },
) {
  const tiles = createMemo(() => masonryClasses(props.items.map((item) => frameRatio(item.frame))));

  return (
    <OmbraRoot {...omit(props, "items")} itemIds={props.items.map((item) => item.id)}>
      <div data-slot="ombra-root" class="text-foreground">
        <div data-slot="ombra-gallery-grid" class={MASONRY_GRID}>
          <For each={props.items}>
            {(item, index) => <Tile item={item} class={tiles()[index()]} />}
          </For>
        </div>
        <SolidViewer items={props.items} />
      </div>
    </OmbraRoot>
  );
}
