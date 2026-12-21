import { expect, test } from "@playwright/test";

import {
  centredPosition,
  glideStart,
  inSlideWindow,
  slideRuns,
  slideSpan,
  slidesMoved,
} from "../src/slide-window";

// MAR-57: only slides near the active one, or near the one the track is centred on, mount.
test.describe("slide window", () => {
  test("mounts slides within reach of the active one", () => {
    expect(inSlideWindow(5, [5, -1], 3)).toBe(true);
    expect(inSlideWindow(2, [5, -1], 3)).toBe(true);
    expect(inSlideWindow(8, [5, -1], 3)).toBe(true);
    expect(inSlideWindow(1, [5, -1], 3)).toBe(false);
    expect(inSlideWindow(9, [5, -1], 3)).toBe(false);
  });

  test("also mounts slides near the centred one when the track scrolls ahead of the active one", () => {
    expect(inSlideWindow(250, [5, 252], 3)).toBe(true);
    expect(inSlideWindow(7, [5, 252], 3)).toBe(true);
    expect(inSlideWindow(100, [5, 252], 3)).toBe(false);
  });

  test("mounts a navigation's destination before the track reaches it", () => {
    expect(inSlideWindow(250, [5, 40, 250], 3)).toBe(true);
    expect(inSlideWindow(150, [5, 40, 250], 3)).toBe(false);
  });

  test("mounts everything with no known anchor or an unknown slide, and nothing extra at reach 0", () => {
    expect(inSlideWindow(120, [-1, -1], 3)).toBe(true);
    expect(inSlideWindow(-1, [5, 5], 3)).toBe(true);
    expect(inSlideWindow(6, [5, 5], 0)).toBe(false);
    expect(inSlideWindow(299, [0, -1], Number.POSITIVE_INFINITY)).toBe(true);
  });

  // MAR-31: a long smooth navigation jumps to a few slides short and glides only the rest.
  test("a long navigation jumps first and glides the last slides", () => {
    expect(glideStart(0, 399, 2)).toBe(397);
    expect(glideStart(399, 0, 2)).toBe(2);
    expect(glideStart(5, 7, 2)).toBe(-1);
    expect(glideStart(5, 3, 2)).toBe(-1);
    expect(glideStart(5, 8, 2)).toBe(6);
  });

  // MAR-580: far slides are not rendered. The first of each run renders one spacer as long as
  // the run, so the track keeps its length with a bounded number of elements.
  test("one slide past the window keeps a box, and each far run is one spacer", () => {
    const anchors = [100, 100, -1];

    expect(slideSpan(100, anchors, 3, 5000)).toEqual({ kind: "content" });
    expect(slideSpan(103, anchors, 3, 5000)).toEqual({ kind: "content" });
    expect(slideSpan(104, anchors, 3, 5000)).toEqual({ kind: "box" });
    expect(slideSpan(96, anchors, 3, 5000)).toEqual({ kind: "box" });
    expect(slideSpan(0, anchors, 3, 5000)).toEqual({ kind: "spacer", slides: 96 });
    expect(slideSpan(1, anchors, 3, 5000)).toEqual({ kind: "none" });
    expect(slideSpan(105, anchors, 3, 5000)).toEqual({ kind: "spacer", slides: 4895 });
    expect(slideSpan(4999, anchors, 3, 5000)).toEqual({ kind: "none" });
  });

  test("a run between two windows ends where the next one starts", () => {
    const anchors = [10, 4000, -1];

    expect(slideSpan(15, anchors, 3, 5000)).toEqual({ kind: "spacer", slides: 3996 - 15 });
    expect(slideSpan(3996, anchors, 3, 5000)).toEqual({ kind: "box" });
    expect(slideSpan(4005, anchors, 3, 5000)).toEqual({ kind: "spacer", slides: 995 });
  });

  test("every slide renders at infinite reach or with no known anchor, and reach 0 keeps a box each side", () => {
    expect(slideSpan(4000, [0, -1], Number.POSITIVE_INFINITY, 5000)).toEqual({ kind: "content" });
    expect(slideSpan(4000, [-1, -1], 3, 5000)).toEqual({ kind: "content" });
    expect(slideSpan(6, [5, 5], 0, 10)).toEqual({ kind: "box" });
    expect(slideSpan(7, [5, 5], 0, 10)).toEqual({ kind: "spacer", slides: 3 });
  });

  // The open's first frame mounts less content (MAR-599), but its boxes and spacers already
  // follow the full reach, so the snap points do not move when the rest of the content mounts.
  test("a smaller content reach drops content but keeps the boxes and spacers of the full reach", () => {
    const anchors = [4, 4, -1];

    expect(slideSpan(4, anchors, 3, 12, 0)).toEqual({ kind: "content" });
    expect(slideSpan(5, anchors, 3, 12, 0)).toEqual({ kind: "box" });
    expect(slideSpan(1, anchors, 3, 12, 0)).toEqual({ kind: "box" });
    expect(slideSpan(8, anchors, 3, 12, 0)).toEqual({ kind: "box" });
    expect(slideSpan(9, anchors, 3, 12, 0)).toEqual({ kind: "spacer", slides: 3 });
    expect(slideSpan(5, anchors, 3, 12, 3)).toEqual({ kind: "content" });
  });

  // Slides counted from the nearest one in view, because the centre can fall on a spacer.
  test("the centred slide is counted in pitches from the nearest slide in view", () => {
    expect(centredPosition(100, 0, 330, 5000)).toBe(100);
    expect(centredPosition(100, 330 * 40 + 100, 330, 5000)).toBe(140);
    expect(centredPosition(100, -330 * 7, 330, 5000)).toBe(93);
    expect(centredPosition(4995, 330 * 40, 330, 5000)).toBe(4999);
    expect(centredPosition(3, -330 * 40, 330, 5000)).toBe(0);
    expect(centredPosition(3, 900, 0, 5000)).toBe(3);
  });

  // MAR-581: a track that renders slides from positions asks only for the window's slides, and
  // its runs agree with each slide's own span, so the spacers it renders are the ones it replaces.
  test("runs give the window's slides and one spacer per far run, as each slide's span does", () => {
    expect(slideRuns([100, 100, -1], 3, 5000)).toEqual([
      { kind: "spacer", start: 0, slides: 96 },
      { kind: "slides", start: 96, end: 105 },
      { kind: "spacer", start: 105, slides: 4895 },
    ]);

    const cases: [number[], number, number][] = [
      [[100, 100, -1], 3, 5000],
      [[10, 4000, -1], 3, 5000],
      [[5, 9, 250], 3, 300],
      [[0, 2, -1], 3, 12],
      [[4999, -1, -1], 3, 5000],
      [[5, 5, -1], 0, 10],
      [[4, 4, -1], 1.5, 12],
      [[3, -1, -1], Number.POSITIVE_INFINITY, 40],
    ];

    for (const [anchors, reach, count] of cases) {
      const spans = slideRuns(anchors, reach, count).flatMap((run) =>
        run.kind === "spacer"
          ? [`spacer:${run.slides}`, ...Array<string>(run.slides - 1).fill("none")]
          : Array.from({ length: run.end - run.start }, () => "slide"),
      );

      const expected = Array.from({ length: count }, (_, position) => {
        const span = slideSpan(position, anchors, reach, count);

        return span.kind === "spacer"
          ? `spacer:${span.slides}`
          : span.kind === "none"
            ? "none"
            : "slide";
      });

      expect(spans, `${anchors} at reach ${reach} of ${count}`).toEqual(expected);
    }
  });

  test("runs with no known anchor open on the first slide, not the whole collection", () => {
    expect(slideRuns([-1, -1, -1], 3, 5000)).toEqual([
      { kind: "slides", start: 0, end: 5 },
      { kind: "spacer", start: 5, slides: 4995 },
    ]);
    expect(slideRuns([0, -1, -1], 3, 0)).toEqual([]);
  });

  // MAR-582: items added before the slide on screen move it by as many slides, which the track
  // scrolls back; the swipe's own movement stays.
  test("counts the slides a change to the collection moved the slide on screen", () => {
    expect(slidesMoved(0, -600, 300, 2, true)).toBe(2);
    expect(slidesMoved(40, 40 - 600 - 25, 300, 2, false)).toBe(2);
    // The browser already held the slide in place.
    expect(slidesMoved(0, 0, 300, 2, true)).toBe(0);
    // Removed before it, and a shorter track that could only scroll back part of the way.
    expect(slidesMoved(0, 300, 300, -1, true)).toBe(-1);
    expect(slidesMoved(0, 300, 300, -2, true)).toBe(-1);
    expect(slidesMoved(0, -600, 0, 2, true)).toBe(0);
  });

  // MAR-702: WebKit scrolls on while the main thread is busy, so a glide can pass half a slide
  // between the last scroll event and the change.
  test("does not count the swipe as slides the collection moved", () => {
    expect(slidesMoved(40, 40 + 210 - 600, 300, 2, false)).toBe(2);
    expect(slidesMoved(40, 40 + 210 - 300, 300, 1, false)).toBe(1);
    expect(slidesMoved(0, 390 - 600, 300, 2, false)).toBe(2);
    // Items added after the slide never move it.
    expect(slidesMoved(40, 40 + 210, 300, 0, false)).toBe(0);
    // The glide ended, forward or back, and the browser held the slide it ended on.
    expect(slidesMoved(0, 300, 300, 2, true)).toBe(0);
    expect(slidesMoved(0, -300, 300, 2, true)).toBe(0);
  });
});
