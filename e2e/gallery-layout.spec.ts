import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  bentoLayout,
  MASONRY_GAP,
  frameRatio,
  masonryClasses,
  masonryLayout,
  overflowIndex,
  overflowLayout,
  ratioClasses,
} from "../registry/ombra/gallery-layout";

const placeValues = new Map([
  ["thousands", 1000],
  ["hundreds", 100],
  ["tens", 10],
  ["ones", 1],
  ["tenths", 0.1],
  ["hundredths", 0.01],
  ["thousandths", 0.001],
]);

/** The number a tile's digit classes for `--<name>-*` add up to, as its `calc()` does. */
function digitSum(classes: string, name: string): number {
  let sum = 0;

  for (const [, place, digit] of classes.matchAll(
    new RegExp(`(?:^| )\\[--${name}-([a-z]+):([1-9])\\]`, "g"),
  )) {
    sum += Number(digit) * (placeValues.get(place ?? "") ?? Number.NaN);
  }

  return Math.round(sum * 1000) / 1000;
}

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

  // MAR-300: the mosaic's "+N" tile, with no template to cap it.
  test("the mosaic shows every photo without a limit, and takes any limit of one tile or more", () => {
    expect(overflowLayout(0)).toEqual({ tiles: 0, regular: 0, hidden: 0 });
    expect(overflowLayout(12)).toEqual({ tiles: 12, regular: 12, hidden: 0 });
    expect(overflowLayout(8, 8)).toEqual({ tiles: 8, regular: 8, hidden: 0 });
    expect(overflowLayout(12, 8)).toEqual({ tiles: 8, regular: 7, hidden: 5 });
    expect(overflowLayout(30, 20.7)).toEqual({ tiles: 20, regular: 19, hidden: 11 });
    expect(overflowLayout(3, 0)).toEqual({ tiles: 1, regular: 0, hidden: 3 });
    expect(overflowLayout(3, Number.NaN)).toEqual({ tiles: 1, regular: 0, hidden: 3 });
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

  // MAR-593: the numbers travel as one class per digit, so a strict style CSP keeps them.
  test("a tile's ratio and tops add up from its digit classes, to three decimals", () => {
    expect(ratioClasses(1.5).split(" ")).toEqual(
      expect.arrayContaining(["[--ombra-ratio-ones:1]", "[--ombra-ratio-tenths:5]"]),
    );

    for (const ratio of [1, 1.5, 0.6667, 1600 / 1067, 2.39, 16 / 9, 12.5]) {
      expect(digitSum(ratioClasses(ratio), "ombra-ratio")).toBe(Math.round(ratio * 1000) / 1000);
    }

    // Tall screenshots too, whose rounding would otherwise overlap the tile below.
    const ratios = Array.from(
      { length: 600 },
      (_, index) => [0.66, 1.5, 1 / 12, 0.75, 1.78, 1][index % 6]!,
    );

    const classes = masonryClasses(ratios);

    // Each tile starts where the tiles its classes render above it end.
    for (const [columns, width, prefix] of [
      [2, "narrow", ""],
      [3, "wide", "md:"],
    ] as const) {
      const bottoms = Array.from({ length: columns }, () => 0);

      for (const tile of classes) {
        const column = Number(
          tile
            .split(" ")
            .find((name) => name.startsWith(`${prefix}col-start-`))
            ?.at(-1),
        );

        const top = digitSum(tile, `ombra-masonry-${width}-top`);

        expect(Math.abs(top - bottoms[column - 1]!)).toBeLessThanOrEqual(0.0005);
        bottoms[column - 1]! += 1 / digitSum(tile, "ombra-ratio") + MASONRY_GAP;
      }
    }
  });

  test("digit classes keep a ratio above zero and within what their places hold", () => {
    expect(digitSum(ratioClasses(0), "ombra-ratio")).toBe(0.001);
    expect(digitSum(ratioClasses(Number.NaN), "ombra-ratio")).toBe(0.001);
    expect(digitSum(ratioClasses(250), "ombra-ratio")).toBe(99.999);
  });

  test("a masonry tile takes its column at both widths", () => {
    const classes = masonryClasses([0.5, 2, 2, 2, 2, 1]).map((tile) => tile.split(" "));
    const narrow = masonryLayout([0.5, 2, 2, 2, 2, 1], 2);
    const wide = masonryLayout([0.5, 2, 2, 2, 2, 1], 3);

    classes.forEach((tile, index) => {
      expect(tile).toContain(`col-start-${narrow[index]!.column}`);
      expect(tile).toContain(`md:col-start-${wide[index]!.column}`);
    });
  });

  test("every digit class the layouts build is spelled out in the source, for Tailwind", () => {
    const source = readFileSync(
      fileURLToPath(new URL("../registry/ombra/gallery-layout.ts", import.meta.url)),
      "utf8",
    );

    const built = new Set<string>();

    const add = (classes: string) => {
      for (const name of classes.split(" ")) {
        if (/^\[--[a-z-]+:[1-9]\]$/.test(name)) built.add(name);
      }
    };

    // Tall photos, so the tops pass 9,000 column widths at both widths.
    const tall = Array.from({ length: 10000 }, (_, index) => 0.3 + ((index * 7919) % 1000) / 10000);

    for (const tile of masonryClasses(tall)) add(tile);

    for (let index = 1; index < 9000; index += 1) add(ratioClasses(index * 0.011111));

    // Every digit of every place: ratios to 99.999, tops to 9,999.999 at both widths.
    expect(built.size).toBe(9 * (5 + 7 + 7));

    for (const name of built) expect(source).toContain(name);
  });
});
