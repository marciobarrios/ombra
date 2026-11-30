// Layout decisions for the gallery's default grid and its bento, mosaic and masonry layouts,
// kept free of React and the DOM so a unit spec covers every case.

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
 * The masonry's gap in column widths. The layout renders it as a share of the column too, so
 * the placement here and the tops on screen agree at every width.
 */
export const MASONRY_GAP = 0.04;

export type MasonryTile = {
  /** The tile's column, from 1, as CSS `grid-column` counts. */
  column: number;
  /** Its top: the tiles above it in its column and their gaps, in column widths. */
  top: number;
};

/**
 * Masonry placement for photos of the given width-over-height ratios, in `columns` columns of
 * equal width with `gap` between tiles, in column widths. Each photo goes to the shortest
 * column, leftmost on a tie, in item order. The shortest column only grows, so each tile
 * starts no higher than the one before it: reading the page top to bottom meets the photos in
 * item order, the order of the DOM, the keyboard and the viewer's slides, rather than one
 * column after another.
 */
export function masonryLayout(
  ratios: readonly number[],
  columns: number,
  gap: number = MASONRY_GAP,
): MasonryTile[] {
  const count = Math.max(1, Math.floor(columns) || 1);
  const bottoms: number[] = Array.from({ length: count }, () => 0);

  return ratios.map((ratio) => {
    let shortest = 0;

    for (let column = 1; column < count; column += 1) {
      if (bottoms[column]! < bottoms[shortest]!) shortest = column;
    }

    const tile = { column: shortest + 1, top: bottoms[shortest]! };

    bottoms[shortest] += 1 / (Number.isFinite(ratio) && ratio > 0 ? ratio : 1) + gap;

    return tile;
  });
}

/**
 * Column counts of the default grid and the masonry: below 768px, and from 768px. Edit both
 * here and in `MASONRY_GRID` and `MASONRY_TILE`, which switch at the same width.
 */
export const MASONRY_COLUMNS = { narrow: 2, wide: 3 } as const;

/**
 * Classes of a masonry grid. Every tile sits in the first row of its column and is pushed down
 * by a top margin: the height of the tiles above it plus their gaps. A percentage margin
 * resolves against the column's width, so `top * 100%` is that height at any width, and the
 * grid grows to the longest column by itself. The column gap is the same share of a column,
 * written as a share of the grid's width. Plain CSS, no measuring: it renders on the server
 * and reflows with the page, so a close lands on a tile wherever it moved.
 */
export const MASONRY_GRID =
  "grid grid-cols-2 items-start gap-x-[calc(100%*var(--ombra-masonry-gap)/(2+var(--ombra-masonry-gap)))] md:grid-cols-3 md:gap-x-[calc(100%*var(--ombra-masonry-gap)/(3+2*var(--ombra-masonry-gap)))]";

/** Classes of a masonry tile, placed by the custom properties `masonryStyles` gives it. */
export const MASONRY_TILE =
  "col-(--ombra-masonry-column) row-start-1 mt-[calc(var(--ombra-masonry-top)*100%)] [--ombra-masonry-column:var(--ombra-masonry-narrow-column)] [--ombra-masonry-top:var(--ombra-masonry-narrow-top)] md:[--ombra-masonry-column:var(--ombra-masonry-wide-column)] md:[--ombra-masonry-top:var(--ombra-masonry-wide-top)]";

/** Inline style with custom properties, which a style object takes as they are. */
export type MasonryStyle = { aspectRatio?: number } & Record<`--${string}`, number>;

/** Inline styles of a masonry grid and its tiles. */
export type MasonryStyles = {
  /** The grid's gap. */
  grid: MasonryStyle;
  /** Each tile's ratio, and its column and top at both widths, in item order. */
  tiles: MasonryStyle[];
};

/**
 * Inline styles for a masonry of tiles with the given width-over-height ratios: the grid's
 * gap, and each tile's ratio and its column and top at both widths.
 */
export function masonryStyles(ratios: readonly number[]): MasonryStyles {
  const narrow = masonryLayout(ratios, MASONRY_COLUMNS.narrow);
  const wide = masonryLayout(ratios, MASONRY_COLUMNS.wide);

  return {
    grid: { "--ombra-masonry-gap": MASONRY_GAP },
    tiles: ratios.map((ratio, index) => ({
      aspectRatio: ratio,
      "--ombra-masonry-narrow-column": narrow[index]!.column,
      "--ombra-masonry-narrow-top": narrow[index]!.top,
      "--ombra-masonry-wide-column": wide[index]!.column,
      "--ombra-masonry-wide-top": wide[index]!.top,
    })),
  };
}
