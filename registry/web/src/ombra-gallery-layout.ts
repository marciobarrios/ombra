import type { OmbraGalleryItem } from "@useombra/core/types";
import { cn } from "cn";

import { overflowIndex } from "../../ombra/gallery-layout";
import type { OverflowLayout } from "../../ombra/gallery-layout";
import { create, setAttributes } from "./attributes";
import type { Gallery, MountedPart } from "./gallery";
import { createGalleryTile } from "./gallery-tile";
import type { GalleryTile, GalleryTileOptions } from "./gallery-tile";
import { ENGLISH } from "./labels";
import { onChange } from "./on-change";
import { OmbraElement } from "./ombra-element";
import { arrange } from "./sources";

const COUNT =
  "absolute inset-0 grid place-items-center rounded-[inherit] bg-black/50 text-2xl font-medium text-white tabular-nums transition-opacity duration-200 motion-reduce:transition-none";

/** The key of the overflow tile among the others, which go by their item's ID. */
const OVERFLOW = Symbol("overflow");

const defaultOverflowLabel = (hidden: number) => `${hidden} more photos`;

/** The triggers' layout inside `<ombra-gallery>`: a tile for each item, kept from draw to draw. */
export abstract class OmbraGalleryLayoutElement extends OmbraElement {
  readonly #tiles = new Map<string | typeof OVERFLOW, GalleryTile>();
  #count: HTMLElement | null = null;
  #pageClasses: string | null = null;

  /** How many tiles show, and how many photos the last one counts. */
  protected abstract split(count: number): OverflowLayout;

  /** The element's own classes, before the page's. */
  protected abstract classesFor(layout: OverflowLayout): string;

  /** The size and place of each item's tile. The overflow tile takes the first hidden photo's. */
  protected abstract place(
    items: readonly OmbraGalleryItem[],
    layout: OverflowLayout,
  ): (position: number) => GalleryTileOptions;

  /** The overflow tile's accessible name. */
  protected overflowName(hidden: number): string {
    return defaultOverflowLabel(hidden);
  }

  static readonly observedAttributes = ["max"];

  #redraw: (() => void) | null = null;

  attributeChangedCallback() {
    this.#redraw?.();
  }

  protected mount(gallery: Gallery): MountedPart {
    const owner = this.closest("ombra-gallery");

    if (!owner) console.warn(`Ombra: <${this.localName}> has to be inside <ombra-gallery>.`);

    this.dataset.slot = this.localName;
    this.#pageClasses ??= this.className;
    this.#redraw = gallery.queueRender;

    // `shownAt` is the photo on the overflow tile, and -1 without one.
    const drawn = onChange(
      (
        items: readonly OmbraGalleryItem[],
        _max: string | null,
        shownAt: number,
        viewing: boolean,
      ) => {
        this.#draw(items, shownAt, viewing);

        return undefined;
      },
    );

    return {
      paint: () => {
        const items = owner?.items ?? [];
        const { phase, activeId } = gallery.state;
        const { regular, hidden } = this.split(items.length);
        const viewing = hidden > 0 && phase !== "closed";
        const openAt = viewing ? items.findIndex(({ id }) => id === activeId) : -1;

        drawn.set(
          items,
          this.getAttribute("max"),
          hidden > 0 ? overflowIndex(openAt, regular, items.length) : -1,
          viewing,
        );
      },
      stop: () => {
        this.#redraw = null;
        drawn.stop();
      },
    };
  }

  #draw(items: readonly OmbraGalleryItem[], shownAt: number, viewing: boolean) {
    const layout = this.split(items.length);
    const { regular, hidden } = layout;
    const optionsAt = this.place(items, layout);
    const shown = items[shownAt];

    const { playVideo } = this.closest("ombra-gallery")?.labels ?? ENGLISH;

    const elements = items.slice(0, regular).map((item, position) => {
      const label = item.video && playVideo(item.alt);

      return this.#tile(item.id, item, { ...optionsAt(position), label }).element;
    });

    if (shown) {
      // It keeps the first hidden photo's shape while it shows another one, so the page behind the
      // open viewer does not reflow. Its photo is a cover crop.
      const tile = this.#tile(OVERFLOW, shown, {
        ...optionsAt(regular),
        label: this.overflowName(hidden),
      });

      tile.button.dataset.overflow = "";
      this.#drawCount(tile.button, hidden, viewing);
      elements.push(tile.element);
    }

    const kept = new Set(elements);

    for (const [key, { element }] of this.#tiles) {
      if (kept.has(element)) continue;

      element.remove();
      this.#tiles.delete(key);
    }

    arrange(this, elements, null);
    this.className = cn(this.classesFor(layout), this.#pageClasses);
  }

  #tile(key: string | typeof OVERFLOW, item: OmbraGalleryItem, options: GalleryTileOptions) {
    const known = this.#tiles.get(key);

    if (known) {
      known.update(item, options);

      return known;
    }

    const tile = createGalleryTile(item, options);

    this.#tiles.set(key, tile);

    return tile;
  }

  /** Hidden while the viewer is open, so the close lands on the bare photo and it fades back in. */
  #drawCount(button: HTMLElement, hidden: number, viewing: boolean) {
    const count = (this.#count ??= create("span", {
      "aria-hidden": "true",
      "data-slot": `${this.localName}-count`,
    }));

    setAttributes(count, { class: cn(COUNT, viewing && "opacity-0") });
    count.textContent = `+${hidden}`;

    if (count.parentNode !== button) button.append(count);
  }
}

/** A layout that can leave photos out, behind its last tile. */
export abstract class OmbraOverflowLayoutElement extends OmbraGalleryLayoutElement {
  /** The overflow tile's accessible name: `4 more photos` unless it is set. */
  // Declared only, so a page can set it before the element is defined.
  declare overflowLabel?: (hidden: number) => string;

  /** The `max` attribute: the most tiles to show. */
  protected get max(): number | undefined {
    const max = Number(this.getAttribute("max") ?? Number.NaN);

    return Number.isNaN(max) ? undefined : max;
  }

  protected override overflowName(hidden: number): string {
    return this.overflowLabel?.(hidden) ?? super.overflowName(hidden);
  }
}
