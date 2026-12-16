// Layout decisions for the gallery's default masonry grid and its bento and mosaic layouts,
// kept free of React and the DOM so a unit spec covers every case.

/** The most tiles a bento shows, the overflow tile included. */
export const BENTO_MAX_TILES = 5;

export type OverflowLayout = {
  /** Tiles on screen, the overflow tile included: up to the limit, or 0 for no items. */
  tiles: number;
  /** Tiles that show one photo each, in order from the first item. */
  regular: number;
  /** Photos behind the overflow tile, the one it shows included. 0 when every photo has a tile. */
  hidden: number;
};

/** How a bento splits its photos: an `OverflowLayout` of 1 to `BENTO_MAX_TILES` tiles. */
export type BentoLayout = OverflowLayout;

/**
 * How a layout of at most `max` tiles splits `count` photos: every photo gets a tile while
 * they fit. Past that, the last tile becomes the overflow tile. It shows the first photo
 * without a tile of its own and counts it with the rest, so 6 photos in 5 tiles read "+2".
 * The limit is at least one tile; leave `max` out for no limit.
 */
export function overflowLayout(count: number, max: number = Infinity): OverflowLayout {
  const items = Math.max(0, Math.floor(count));
  const limit = Math.max(1, Math.floor(max) || 1);
  const tiles = Math.min(items, limit);

  if (items <= limit) return { tiles, regular: tiles, hidden: 0 };

  return { tiles, regular: tiles - 1, hidden: items - (tiles - 1) };
}

/** How a bento splits `count` photos: `overflowLayout`, with no more tiles than its templates. */
export function bentoLayout(count: number, max: number = BENTO_MAX_TILES): BentoLayout {
  return overflowLayout(count, Math.min(BENTO_MAX_TILES, max));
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

    bottoms[shortest]! += 1 / (Number.isFinite(ratio) && ratio > 0 ? ratio : 1) + gap;

    return tile;
  });
}

/**
 * Column counts of the default grid and the masonry: below 768px, and from 768px. Edit both
 * here and in `MASONRY_GRID`, `NARROW_COLUMNS` and `WIDE_COLUMNS`, which switch at the same width.
 */
export const MASONRY_COLUMNS = { narrow: 2, wide: 3 } as const;

// Ombra renders no inline styles, so it works under a strict style CSP (MAR-85, MAR-593). A
// tile's continuous numbers (its ratio, its top in the masonry) travel as classes instead: one
// class per decimal digit sets a custom property to that digit, and a `calc()` weighs each
// place and adds them up. They render on the server, so the layout is in place before
// hydration, and a zero digit needs no class: every place falls back to 0.
//
// Tailwind writes CSS only for class names it finds spelled out in the source, comments
// included, and the code below builds them, so every one it can build is listed here. Keep
// the list in step with `PLACES` and the names; a unit spec checks it.
//
//   [--ombra-ratio-tens:1] [--ombra-ratio-tens:2] [--ombra-ratio-tens:3] [--ombra-ratio-tens:4] [--ombra-ratio-tens:5] [--ombra-ratio-tens:6] [--ombra-ratio-tens:7] [--ombra-ratio-tens:8] [--ombra-ratio-tens:9]
//   [--ombra-ratio-ones:1] [--ombra-ratio-ones:2] [--ombra-ratio-ones:3] [--ombra-ratio-ones:4] [--ombra-ratio-ones:5] [--ombra-ratio-ones:6] [--ombra-ratio-ones:7] [--ombra-ratio-ones:8] [--ombra-ratio-ones:9]
//   [--ombra-ratio-tenths:1] [--ombra-ratio-tenths:2] [--ombra-ratio-tenths:3] [--ombra-ratio-tenths:4] [--ombra-ratio-tenths:5] [--ombra-ratio-tenths:6] [--ombra-ratio-tenths:7] [--ombra-ratio-tenths:8] [--ombra-ratio-tenths:9]
//   [--ombra-ratio-hundredths:1] [--ombra-ratio-hundredths:2] [--ombra-ratio-hundredths:3] [--ombra-ratio-hundredths:4] [--ombra-ratio-hundredths:5] [--ombra-ratio-hundredths:6] [--ombra-ratio-hundredths:7] [--ombra-ratio-hundredths:8] [--ombra-ratio-hundredths:9]
//   [--ombra-ratio-thousandths:1] [--ombra-ratio-thousandths:2] [--ombra-ratio-thousandths:3] [--ombra-ratio-thousandths:4] [--ombra-ratio-thousandths:5] [--ombra-ratio-thousandths:6] [--ombra-ratio-thousandths:7] [--ombra-ratio-thousandths:8] [--ombra-ratio-thousandths:9]
//   [--ombra-masonry-narrow-top-thousands:1] [--ombra-masonry-narrow-top-thousands:2] [--ombra-masonry-narrow-top-thousands:3] [--ombra-masonry-narrow-top-thousands:4] [--ombra-masonry-narrow-top-thousands:5] [--ombra-masonry-narrow-top-thousands:6] [--ombra-masonry-narrow-top-thousands:7] [--ombra-masonry-narrow-top-thousands:8] [--ombra-masonry-narrow-top-thousands:9]
//   [--ombra-masonry-narrow-top-hundreds:1] [--ombra-masonry-narrow-top-hundreds:2] [--ombra-masonry-narrow-top-hundreds:3] [--ombra-masonry-narrow-top-hundreds:4] [--ombra-masonry-narrow-top-hundreds:5] [--ombra-masonry-narrow-top-hundreds:6] [--ombra-masonry-narrow-top-hundreds:7] [--ombra-masonry-narrow-top-hundreds:8] [--ombra-masonry-narrow-top-hundreds:9]
//   [--ombra-masonry-narrow-top-tens:1] [--ombra-masonry-narrow-top-tens:2] [--ombra-masonry-narrow-top-tens:3] [--ombra-masonry-narrow-top-tens:4] [--ombra-masonry-narrow-top-tens:5] [--ombra-masonry-narrow-top-tens:6] [--ombra-masonry-narrow-top-tens:7] [--ombra-masonry-narrow-top-tens:8] [--ombra-masonry-narrow-top-tens:9]
//   [--ombra-masonry-narrow-top-ones:1] [--ombra-masonry-narrow-top-ones:2] [--ombra-masonry-narrow-top-ones:3] [--ombra-masonry-narrow-top-ones:4] [--ombra-masonry-narrow-top-ones:5] [--ombra-masonry-narrow-top-ones:6] [--ombra-masonry-narrow-top-ones:7] [--ombra-masonry-narrow-top-ones:8] [--ombra-masonry-narrow-top-ones:9]
//   [--ombra-masonry-narrow-top-tenths:1] [--ombra-masonry-narrow-top-tenths:2] [--ombra-masonry-narrow-top-tenths:3] [--ombra-masonry-narrow-top-tenths:4] [--ombra-masonry-narrow-top-tenths:5] [--ombra-masonry-narrow-top-tenths:6] [--ombra-masonry-narrow-top-tenths:7] [--ombra-masonry-narrow-top-tenths:8] [--ombra-masonry-narrow-top-tenths:9]
//   [--ombra-masonry-narrow-top-hundredths:1] [--ombra-masonry-narrow-top-hundredths:2] [--ombra-masonry-narrow-top-hundredths:3] [--ombra-masonry-narrow-top-hundredths:4] [--ombra-masonry-narrow-top-hundredths:5] [--ombra-masonry-narrow-top-hundredths:6] [--ombra-masonry-narrow-top-hundredths:7] [--ombra-masonry-narrow-top-hundredths:8] [--ombra-masonry-narrow-top-hundredths:9]
//   [--ombra-masonry-narrow-top-thousandths:1] [--ombra-masonry-narrow-top-thousandths:2] [--ombra-masonry-narrow-top-thousandths:3] [--ombra-masonry-narrow-top-thousandths:4] [--ombra-masonry-narrow-top-thousandths:5] [--ombra-masonry-narrow-top-thousandths:6] [--ombra-masonry-narrow-top-thousandths:7] [--ombra-masonry-narrow-top-thousandths:8] [--ombra-masonry-narrow-top-thousandths:9]
//   [--ombra-masonry-wide-top-thousands:1] [--ombra-masonry-wide-top-thousands:2] [--ombra-masonry-wide-top-thousands:3] [--ombra-masonry-wide-top-thousands:4] [--ombra-masonry-wide-top-thousands:5] [--ombra-masonry-wide-top-thousands:6] [--ombra-masonry-wide-top-thousands:7] [--ombra-masonry-wide-top-thousands:8] [--ombra-masonry-wide-top-thousands:9]
//   [--ombra-masonry-wide-top-hundreds:1] [--ombra-masonry-wide-top-hundreds:2] [--ombra-masonry-wide-top-hundreds:3] [--ombra-masonry-wide-top-hundreds:4] [--ombra-masonry-wide-top-hundreds:5] [--ombra-masonry-wide-top-hundreds:6] [--ombra-masonry-wide-top-hundreds:7] [--ombra-masonry-wide-top-hundreds:8] [--ombra-masonry-wide-top-hundreds:9]
//   [--ombra-masonry-wide-top-tens:1] [--ombra-masonry-wide-top-tens:2] [--ombra-masonry-wide-top-tens:3] [--ombra-masonry-wide-top-tens:4] [--ombra-masonry-wide-top-tens:5] [--ombra-masonry-wide-top-tens:6] [--ombra-masonry-wide-top-tens:7] [--ombra-masonry-wide-top-tens:8] [--ombra-masonry-wide-top-tens:9]
//   [--ombra-masonry-wide-top-ones:1] [--ombra-masonry-wide-top-ones:2] [--ombra-masonry-wide-top-ones:3] [--ombra-masonry-wide-top-ones:4] [--ombra-masonry-wide-top-ones:5] [--ombra-masonry-wide-top-ones:6] [--ombra-masonry-wide-top-ones:7] [--ombra-masonry-wide-top-ones:8] [--ombra-masonry-wide-top-ones:9]
//   [--ombra-masonry-wide-top-tenths:1] [--ombra-masonry-wide-top-tenths:2] [--ombra-masonry-wide-top-tenths:3] [--ombra-masonry-wide-top-tenths:4] [--ombra-masonry-wide-top-tenths:5] [--ombra-masonry-wide-top-tenths:6] [--ombra-masonry-wide-top-tenths:7] [--ombra-masonry-wide-top-tenths:8] [--ombra-masonry-wide-top-tenths:9]
//   [--ombra-masonry-wide-top-hundredths:1] [--ombra-masonry-wide-top-hundredths:2] [--ombra-masonry-wide-top-hundredths:3] [--ombra-masonry-wide-top-hundredths:4] [--ombra-masonry-wide-top-hundredths:5] [--ombra-masonry-wide-top-hundredths:6] [--ombra-masonry-wide-top-hundredths:7] [--ombra-masonry-wide-top-hundredths:8] [--ombra-masonry-wide-top-hundredths:9]
//   [--ombra-masonry-wide-top-thousandths:1] [--ombra-masonry-wide-top-thousandths:2] [--ombra-masonry-wide-top-thousandths:3] [--ombra-masonry-wide-top-thousandths:4] [--ombra-masonry-wide-top-thousandths:5] [--ombra-masonry-wide-top-thousandths:6] [--ombra-masonry-wide-top-thousandths:7] [--ombra-masonry-wide-top-thousandths:8] [--ombra-masonry-wide-top-thousandths:9]

/** Decimal places, most significant first, worth 1,000 down to 0.001. */
const PLACES = [
  "thousands",
  "hundreds",
  "tens",
  "ones",
  "tenths",
  "hundredths",
  "thousandths",
] as const;

/**
 * Classes that spell `value` to three decimals as the digits `--<name>-<place>`, in the last
 * `places` of `PLACES`. The value is clamped to what those places hold, and to at least `least`
 * thousandths.
 */
function digitClasses(value: number, name: string, places: number, least = 0): string[] {
  const scaled = Math.round((Number.isFinite(value) ? value : 0) * 1000);
  let rest = Math.min(Math.max(scaled, least), 10 ** places - 1);
  const classes: string[] = [];

  for (let place = PLACES.length - 1; rest > 0; place -= 1) {
    const digit = rest % 10;

    rest = (rest - digit) / 10;

    if (digit > 0) classes.push(`[--${name}-${PLACES[place]}:${digit}]`);
  }

  return classes;
}

/** Adds the ratio's digits, tens to thousandths, up into `--ombra-ratio` and the `aspect-ratio`. */
const RATIO =
  "aspect-(--ombra-ratio) [--ombra-ratio:calc(var(--ombra-ratio-tens,0)*10_+_var(--ombra-ratio-ones,0)*1_+_var(--ombra-ratio-tenths,0)*0.1_+_var(--ombra-ratio-hundredths,0)*0.01_+_var(--ombra-ratio-thousandths,0)*0.001)]";

/** A width over height as `ratioClasses` renders it: to three decimals, 0.001 to 99.999. */
function shownRatio(ratio: number): number {
  const scaled = Math.round((Number.isFinite(ratio) ? ratio : 0) * 1000);

  return Math.min(Math.max(scaled, 1), 99_999) / 1000;
}

/**
 * Classes that give a tile the width-over-height `ratio`, up to 99.999, as `--ombra-ratio` and
 * its `aspect-ratio`, to three decimals.
 */
export function ratioClasses(ratio: number): string {
  return [RATIO, ...digitClasses(ratio, "ombra-ratio", 5, 1)].join(" ");
}

/** A tile's column below 768px, and from 768px. */
const NARROW_COLUMNS = ["col-start-1", "col-start-2"] as const;
const WIDE_COLUMNS = ["md:col-start-1", "md:col-start-2", "md:col-start-3"] as const;

/**
 * Classes of a masonry grid. Every tile sits in the first row of its column and is pushed down
 * by a top margin: the height of the tiles above it plus their gaps. A percentage margin
 * resolves against the column's width, so `top * 100%` is that height at any width, and the
 * grid grows to the longest column by itself. The column gap is the same share of a column,
 * written as a share of the grid's width; `--ombra-masonry-gap` is `MASONRY_GAP`. Plain CSS,
 * no measuring: it renders on the server and reflows with the page, so a close lands on a tile
 * wherever it moved.
 */
export const MASONRY_GRID =
  "grid grid-cols-2 items-start [--ombra-masonry-gap:0.04] gap-x-[calc(100%*var(--ombra-masonry-gap)/(2+var(--ombra-masonry-gap)))] md:grid-cols-3 md:gap-x-[calc(100%*var(--ombra-masonry-gap)/(3+2*var(--ombra-masonry-gap)))]";

/** Classes every masonry tile shares: its top margin, from its top's digits at each width. */
const MASONRY_TOP =
  "row-start-1 mt-[calc(var(--ombra-masonry-top)*100%)] [--ombra-masonry-top:calc(var(--ombra-masonry-narrow-top-thousands,0)*1000_+_var(--ombra-masonry-narrow-top-hundreds,0)*100_+_var(--ombra-masonry-narrow-top-tens,0)*10_+_var(--ombra-masonry-narrow-top-ones,0)*1_+_var(--ombra-masonry-narrow-top-tenths,0)*0.1_+_var(--ombra-masonry-narrow-top-hundredths,0)*0.01_+_var(--ombra-masonry-narrow-top-thousandths,0)*0.001)] md:[--ombra-masonry-top:calc(var(--ombra-masonry-wide-top-thousands,0)*1000_+_var(--ombra-masonry-wide-top-hundreds,0)*100_+_var(--ombra-masonry-wide-top-tens,0)*10_+_var(--ombra-masonry-wide-top-ones,0)*1_+_var(--ombra-masonry-wide-top-tenths,0)*0.1_+_var(--ombra-masonry-wide-top-hundredths,0)*0.01_+_var(--ombra-masonry-wide-top-thousandths,0)*0.001)]";

/**
 * Classes for a masonry of tiles with the given width-over-height ratios: each tile's ratio,
 * and its column and top, up to 9,999.999 column widths, at both widths, in item order.
 */
export function masonryClasses(ratios: readonly number[]): string[] {
  // Place the tiles by the ratios their classes render, so a tall tile's rounding never
  // pushes it into the tile below.
  const shown = ratios.map(shownRatio);
  const narrow = masonryLayout(shown, MASONRY_COLUMNS.narrow);
  const wide = masonryLayout(shown, MASONRY_COLUMNS.wide);

  return shown.map((ratio, index) =>
    [
      MASONRY_TOP,
      NARROW_COLUMNS[narrow[index]!.column - 1],
      WIDE_COLUMNS[wide[index]!.column - 1],
      ratioClasses(ratio),
      ...digitClasses(narrow[index]!.top, "ombra-masonry-narrow-top", 7),
      ...digitClasses(wide[index]!.top, "ombra-masonry-wide-top", 7),
    ].join(" "),
  );
}

// The inline-style placement an `ombra-gallery.tsx` from before MAR-593 imports. Adding
// `ombra-gallery` again (or `ombra-bento` or `ombra-mosaic`, which install it) to a project
// whose gallery is older replaces this file under it. Keep these until such galleries are rare.

/**
 * @deprecated Use `masonryClasses`. Classes of a masonry tile, placed by the custom properties
 * `masonryStyles` gives it.
 */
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
 * @deprecated Use `masonryClasses`, which a strict style CSP keeps. Inline styles for a masonry
 * of tiles with the given width-over-height ratios: the grid's gap, and each tile's ratio and
 * its column and top at both widths.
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

// From Ombra 0.1.0, item @ombra/ombra-gallery. Upgrade guide: https://www.useombra.dev/docs/upgrading
