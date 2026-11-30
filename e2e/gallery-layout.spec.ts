import { expect, test } from "@playwright/test";

import {
  bentoLayout,
  frameRatio,
  MASONRY_COLUMNS,
  MASONRY_GAP,
  masonryLayout,
  masonryStyles,
  overflowIndex,
  photoRatio,
} from "../registry/ombra/gallery-layout";

// MAR-26: the bento's tiles and overflow, and the mosaic's row ratios.
// MAR-73: the masonry's columns, in reading order.
// MAR-229: the default grid shares the masonry's placement.
test.describe("gallery layouts", () => {
  test("every photo gets a tile while they fit", () => {
    expect(bentoLayout(0)).toEqual({ tiles: 0, regular: 0, hidden: 0 });
    expect(bentoLayout(3)).toEqual({ tiles: 3, regular: 3, hidden: 0 });
    expect(bentoLayout(5)).toEqual({ tiles: 5, regular: 5, hidden: 0 });
  });

  test("past the limit, the last tile counts the photo it shows with the rest", () => {
    expect(bentoLayout(6)).toEqual({ tiles: 5, regular: 4, hidden: 2 });
    expect(bentoLayout(12, 3)).toEqual({ tiles: 3, regular: 2, hidden: 10 });
    expect(bentoLayout(2, 1)).toEqual({ tiles: 1, regular: 0, hidden: 2 });
  });

  test("the limit stays between one tile and the largest template", () => {
    expect(bentoLayout(9, 12)).toEqual({ tiles: 5, regular: 4, hidden: 5 });
    expect(bentoLayout(4, 0)).toEqual({ tiles: 1, regular: 0, hidden: 4 });
    expect(bentoLayout(4, Number.NaN)).toEqual({ tiles: 1, regular: 0, hidden: 4 });
  });

  test("the overflow tile follows a hidden photo the open viewer shows, and only a hidden one", () => {
    expect(overflowIndex(-1, 4, 8)).toBe(4);
    expect(overflowIndex(2, 4, 8)).toBe(4);
    expect(overflowIndex(6, 4, 8)).toBe(6);
    expect(overflowIndex(8, 4, 8)).toBe(4);
  });

  test("reads a frame as width over height", () => {
    expect(frameRatio("3 / 2")).toBe(1.5);
    expect(frameRatio("1600/1067")).toBeCloseTo(1.4995);
    expect(frameRatio("2")).toBe(2);
    expect(frameRatio("auto")).toBe(1);
    expect(frameRatio("3 / 0")).toBe(1);
  });

  test("reads a photo's shape from its size, and from its frame without one", () => {
    expect(photoRatio({ width: 1600, height: 2400, frame: "1 / 1" })).toBeCloseTo(2 / 3);
    expect(photoRatio({ frame: "16 / 9" })).toBeCloseTo(16 / 9);
    expect(photoRatio({ width: 1600, height: 0, frame: "4 / 5" })).toBe(0.8);
  });

  test("each photo goes to the shortest column, leftmost on a tie", () => {
    // A tall photo, then wide ones: the second column takes them until it passes the first.
    expect(masonryLayout([0.5, 2, 2, 2, 2, 1], 2, 0)).toEqual([
      { column: 1, top: 0 },
      { column: 2, top: 0 },
      { column: 2, top: 0.5 },
      { column: 2, top: 1 },
      { column: 2, top: 1.5 },
      { column: 1, top: 2 },
    ]);
    // Equal photo heights, but more gaps: the column with fewer tiles is shorter.
    expect(masonryLayout([1, 2, 2, 1], 2, 0.1).at(-1)).toEqual({ column: 1, top: 1.1 });
  });

  test("tiles start in item order from the top, not one column after another", () => {
    // MAR-73 review: with the gap counted as rendered, tile 4 cannot start below tile 5.
    const sequences = [
      [1 / 1.04, 2, 2, 1, 1],
      [0.66, 1.5, 0.75, 1.78, 0.8, 1, 1.33, 0.66, 1.5, 2],
    ];

    for (const ratios of sequences) {
      for (const columns of [2, 3]) {
        const tops = masonryLayout(ratios, columns).map((tile) => tile.top);

        expect(tops).toEqual(tops.toSorted((a, b) => a - b));
      }
    }
  });

  test("keeps one column for a column count it cannot use, and a square for an unreadable ratio", () => {
    expect(masonryLayout([1, 1], 0, 0)).toEqual([
      { column: 1, top: 0 },
      { column: 1, top: 1 },
    ]);
    expect(masonryLayout([Number.NaN, 1], 1, 0)[1]).toEqual({ column: 1, top: 1 });
  });

  test("styles place each tile by the narrow and wide layouts", () => {
    const ratios = [2 / 3, 1, 16 / 9, 4 / 5];
    const narrow = masonryLayout(ratios, MASONRY_COLUMNS.narrow);
    const wide = masonryLayout(ratios, MASONRY_COLUMNS.wide);
    const styles = masonryStyles(ratios);

    expect(styles.grid).toEqual({ "--ombra-masonry-gap": MASONRY_GAP });
    expect(styles.tiles).toEqual(
      ratios.map((ratio, index) => ({
        aspectRatio: ratio,
        "--ombra-masonry-narrow-column": narrow[index]!.column,
        "--ombra-masonry-narrow-top": narrow[index]!.top,
        "--ombra-masonry-wide-column": wide[index]!.column,
        "--ombra-masonry-wide-top": wide[index]!.top,
      })),
    );
  });
});
