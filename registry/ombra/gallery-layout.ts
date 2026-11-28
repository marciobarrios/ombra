// Layout decisions for the gallery's bento, mosaic and masonry layouts, kept free of React and
// the DOM so a unit spec covers every case.

/** The most tiles a bento shows, the overflow tile included. */
export const BENTO_MAX_TILES = 5;

export type BentoLayout = {
  /** Tiles on screen, the overflow tile included: 1 to `BENTO_MAX_TILES`, or 0 for no items. */
  tiles: number;
  /** Tiles that show one photo each, in order from the first item. */
  regular: number;
  /** Photos behind the overflow tile, the one it shows included. 0 when every photo has a tile. */
  hidden: number;
};

/**
 * How a bento splits `count` photos: every photo gets a tile while they fit in `max`. Past
 * that, the last tile becomes the overflow tile. It shows the first photo without a tile of
 * its own and counts it with the rest, so 6 photos in 5 tiles read "+2".
 */
export function bentoLayout(count: number, max: number = BENTO_MAX_TILES): BentoLayout {
  const items = Math.max(0, Math.floor(count));
  const limit = Math.min(BENTO_MAX_TILES, Math.max(1, Math.floor(max) || 1));
  const tiles = Math.min(items, limit);

  if (items <= limit) return { tiles, regular: tiles, hidden: 0 };

  return { tiles, regular: tiles - 1, hidden: items - (tiles - 1) };
}

/**
 * The photo the overflow tile shows and opens: the first hidden photo. While the viewer is
 * open on a hidden photo, the tile takes that photo, so the close lands on the tile with the
 * same image (a close never morphs onto a different photo). Pass -1 once the viewer has closed,
 * so the tile goes back to the first hidden photo.
 */
export function overflowIndex(openIndex: number, firstHidden: number, count: number): number {
  return openIndex >= firstHidden && openIndex < count ? openIndex : firstHidden;
}

/** Width over height of a CSS aspect-ratio value such as "3 / 2" or "1.5". 1 when unreadable. */
export function frameRatio(frame: string): number {
  const [width, height = "1"] = frame.split("/");
  const ratio = Number(width) / Number(height);

  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}

/** Width over height of a photo: its intrinsic size when both sides are given, else its frame. */
export function photoRatio(photo: { width?: number; height?: number; frame: string }): number {
  const { width = 0, height = 0 } = photo;

  return width > 0 && height > 0 ? width / height : frameRatio(photo.frame);
}

/**
 * A masonry column's gap in column widths, for choosing the shortest column. The real ratio
 * depends on the rendered width; this one only breaks near ties, so a column of many small
 * tiles counts as a little taller than one of a few large tiles.
 */
const GAP_ESTIMATE = 0.05;

export type MasonryTile = {
  /** The tile's column, from 1, as CSS `grid-column` counts. */
  column: number;
  /** Height of the tiles above it in its column, in column widths. */
  offset: number;
  /** Number of tiles above it in its column, so the gaps between them add up. */
  above: number;
};

/**
 * Masonry placement for photos of the given width-over-height ratios, in `columns` columns of
 * equal width. Each photo goes to the shortest column, leftmost on a tie, in item order. The
 * shortest column only grows, so each tile starts no higher than the one before it, give or
 * take a gap: reading the page top to bottom meets the photos in item order, the order of the
 * DOM, the keyboard and the viewer's slides, rather than one column after another.
 */
export function masonryLayout(ratios: readonly number[], columns: number): MasonryTile[] {
  const count = Math.max(1, Math.floor(columns) || 1);
  const offsets: number[] = Array.from({ length: count }, () => 0);
  const tiles: number[] = Array.from({ length: count }, () => 0);

  return ratios.map((ratio) => {
    let shortest = 0;

    for (let column = 1; column < count; column += 1) {
      const height = offsets[column]! + tiles[column]! * GAP_ESTIMATE;

      if (height < offsets[shortest]! + tiles[shortest]! * GAP_ESTIMATE) shortest = column;
    }

    const tile = { column: shortest + 1, offset: offsets[shortest]!, above: tiles[shortest]! };

    offsets[shortest] += 1 / (Number.isFinite(ratio) && ratio > 0 ? ratio : 1);
    tiles[shortest] += 1;

    return tile;
  });
}
