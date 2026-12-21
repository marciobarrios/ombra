import { expect, test } from "@playwright/test";

import { announcementFor, createSlideTrack, defaultAnnouncement } from "../src/slide-track";
import type { TrackAction } from "../src/slide-track";

// A framework that renders later mounts a navigation's destination after `navigate` returns, so
// the track must scroll only then, and only if nothing has ended the navigation since (MAR-297).

const ids = ["a", "b", "c"];

/** A track 100 px wide over three 100 px slides, which stands in for the members it reads. */
function setUp(commit: (action: TrackAction) => void | Promise<void>) {
  const listeners = new Map<string, () => void>();
  const asked: string[] = [];
  let left = 0;

  const box = (x: () => number) => () => ({ left: x(), width: 100 });

  const slides = ids.map((_, index): HTMLElement =>
    Object.assign(Object.create(null), {
      clientWidth: 100,
      getBoundingClientRect: box(() => index * 100 - left),
    }),
  );

  const track: HTMLElement = Object.assign(Object.create(null), {
    clientWidth: 100,
    scrollWidth: 300,
    style: { setProperty: () => {}, removeProperty: () => {} },
    querySelector: () => slides[0],
    querySelectorAll: () => slides,
    getBoundingClientRect: box(() => 0),
    addEventListener: (type: string, listener: () => void) => void listeners.set(type, listener),
    removeEventListener: (type: string) => void listeners.delete(type),
    scrollTo: (to: { left: number }) => {
      left = to.left;
    },
  });

  Object.defineProperty(track, "scrollLeft", { get: () => left });

  Object.assign(globalThis, {
    window: { clearTimeout: () => {}, setTimeout: () => 0 },
    getComputedStyle: () => ({ direction: "ltr", columnGap: "0px", width: "100px" }),
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  });

  const controller = createSlideTrack(track, {
    gallery: {
      current: {
        state: { phase: "open", itemIds: ids },
        latestActiveId: () => "a",
        requestActive: (itemId) => void asked.push(itemId),
        answerWait: () => 0,
        slideFor: (itemId) => slides[ids.indexOf(itemId)] ?? null,
        slideItem: (slide) => ids[slides.findIndex((each) => each === slide)] ?? null,
      },
    },
    settings: {
      current: {
        reduced: false,
        reach: 3,
        positions: new Map(ids.map((itemId, index) => [itemId, index])),
      },
    },
    hold: () => "free",
    send: () => {},
    commit,
    rested: () => {},
  });

  return { controller, listeners, asked, left: () => left };
}

test.describe("slide track", () => {
  test("a synchronous commit scrolls before navigate returns", () => {
    const { controller, asked, left } = setUp(() => {});

    controller.navigate("c", "auto");

    expect([left(), asked]).toEqual([200, ["c"]]);
    expect(controller.centred()).toBe("c");
  });

  test("an asynchronous commit scrolls once its slides are in the DOM", async () => {
    let shown = () => {};
    const { controller, asked, left } = setUp(() => new Promise((done) => (shown = done)));

    controller.navigate("b", "auto");
    expect([left(), asked]).toEqual([0, []]);

    shown();
    await Promise.resolve();
    await Promise.resolve();
    expect([left(), asked]).toEqual([100, ["b"]]);
  });

  test("a commit that lands after a press, a newer navigation or destroy scrolls nowhere", async () => {
    for (const end of ["press", "navigation", "destroy"]) {
      const shown: (() => void)[] = [];
      const { controller, listeners, left } = setUp(() => new Promise((done) => shown.push(done)));

      controller.navigate("c", "smooth");

      if (end === "press") listeners.get("pointerdown")?.();
      else if (end === "navigation") controller.navigate("b", "smooth");
      else controller.destroy();

      shown[0]?.();
      await Promise.resolve();
      await Promise.resolve();
      expect(left(), end).toBe(0);
    }
  });

  test("announces an item by its position, and nothing once it is gone", () => {
    expect(announcementFor(ids, "b", defaultAnnouncement)).toBe("Image 2 of 3");
    expect(announcementFor(ids, "z", defaultAnnouncement)).toBe("");
    expect(announcementFor(ids, null, defaultAnnouncement)).toBe("");
  });
});
