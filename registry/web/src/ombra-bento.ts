import type { OmbraGalleryItem } from "@useombra/core/types";

import { bentoLayout } from "../../ombra/gallery-layout";
import type { OverflowLayout } from "../../ombra/gallery-layout";
import { setAttributes } from "./attributes";
import { OmbraOverflowLayoutElement } from "./ombra-gallery-layout";

// One template per tile count. Tile n takes the nth area letter. Classes rather than inline styles,
// so a strict style CSP keeps the layout.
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
 * A bento layout for `<ombra-gallery>`: one large photo and smaller ones around it, with a "+N" tile
 * when the photos outnumber the tiles. `max` is the most tiles to show, that one included: 1 to 5,
 * and 5 unless it is set.
 */
export class OmbraBentoElement extends OmbraOverflowLayoutElement {
  protected split(count: number) {
    return bentoLayout(count, this.max);
  }

  protected classesFor({ tiles }: OverflowLayout) {
    setAttributes(this, { "data-tiles": tiles > 0 ? tiles : null });

    // Without photos it takes no room.
    return tiles > 0
      ? `grid aspect-[4/3] gap-1.5 md:aspect-[16/9] ${TEMPLATES[tiles] ?? ""}`
      : "contents";
  }

  protected place(_items: readonly OmbraGalleryItem[], { regular }: OverflowLayout) {
    return (position: number) => ({
      sizes:
        position === 0 && regular > 0
          ? "(min-width: 768px) 50vw, 100vw"
          : "(min-width: 768px) 25vw, 50vw",
      className: AREAS[position],
    });
  }
}
