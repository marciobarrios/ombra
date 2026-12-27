import { expect, test } from "@playwright/test";

import { announcementFor, createSlideTrack, defaultAnnouncement } from "../src/slide-track";
import type { SlideTrackController, TrackAction } from "../src/slide-track";

// A framework that renders later mounts a navigation's destination after `navigate` returns, so
// the track must scroll only then, and only if nothing has ended the navigation since (MAR-297).

const ids = ["a", "b", "c"];

/** A track 100 px wide over three 100 px slides, which stands in for the members it reads. */
function setUp(
  commit: (action: TrackAction) => void | Promise<void>,
  request: (track: SlideTrackController) => void = () => {},
) {
  const frames: (() => void)[] = [];
  const listeners = new Map<string, () => void>();
  const asked: string[] = [];
  const behaviors: (string | undefined)[] = [];
  const sent: TrackAction[] = [];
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
    scrollTo: (to: ScrollToOptions) => {
      left = to.left ?? left;
      behaviors.push(to.behavior);
    },
  });

  Object.defineProperty(track, "scrollLeft", { get: () => left });

  Object.assign(globalThis, {
    window: { clearTimeout: () => {}, setTimeout: () => 0 },
    getComputedStyle: () => ({ direction: "ltr", columnGap: "0px", width: "100px" }),
    requestAnimationFrame: (callback: () => void) => frames.push(callback),
    cancelAnimationFrame: (id: number) => {
      frames[id - 1] = () => {};
    },
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  });

  const controller: SlideTrackController = createSlideTrack(track, {
    gallery: {
      current: {
        state: { phase: "open", itemIds: ids },
        latestActiveId: () => "a",
        requestActive: (itemId) => {
          asked.push(itemId);
          request(controller);
        },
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
    send: (action) => void sent.push(action),
    commit,
    rested: () => {},
  });

  /** Runs the queued frames, and the ones they queue. */
  const runFrames = () => {
    for (const callback of frames) callback();
  };

  const swipeTo = (to: number) => {
    left = to;
    listeners.get("scroll")?.();
    listeners.get("scrollend")?.();
  };

  return { controller, listeners, asked, behaviors, sent, runFrames, swipeTo, left: () => left };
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

  test("a commit that lands after its navigation ended scrolls nowhere", async () => {
    const ends = {
      press: ({ listeners }) => listeners.get("pointerdown")?.(),
      "a newer navigation": ({ controller }) => controller.navigate("b", "auto"),
      "going back to the active photo": ({ controller }) => controller.navigate("a", "auto"),
      destroy: ({ controller }) => controller.destroy(),
    } satisfies Record<string, (setup: ReturnType<typeof setUp>) => void>;

    for (const [name, end] of Object.entries(ends)) {
      const shown: (() => void)[] = [];
      const setup = setUp(() => new Promise((done) => shown.push(done)));

      setup.controller.navigate("c", "auto");
      end(setup);
      shown[0]?.();
      await Promise.resolve();
      await Promise.resolve();
      expect([setup.left(), setup.asked], name).toEqual([0, []]);
    }
  });

  test("going back to the active photo while slides mount returns to it, then rests", async () => {
    // The track is on "a", or on a "b" its parent refused.
    for (const from of [0, 100]) {
      const shown: (() => void)[] = [];

      const { controller, swipeTo, left } = setUp(({ type }) =>
        type === "navigation-started" ? new Promise((done) => shown.push(done)) : undefined,
      );

      if (from > 0) swipeTo(from);

      controller.navigate("c", "smooth");
      controller.navigate("a", "smooth");

      for (const show of shown) show();
      await Promise.resolve();
      await Promise.resolve();
      expect(left()).toBe(0);

      if (from > 0) swipeTo(0);

      expect(controller.navigationTarget()).toBeNull();
    }
  });

  test("an earlier scroll that ends does not start a navigation still mounting its slides", () => {
    const { controller, swipeTo, left } = setUp(() => new Promise(() => {}));

    controller.navigate("c", "smooth");
    swipeTo(10);
    controller.reordered();

    expect(left()).toBe(10);
    expect(controller.navigationTarget()).toBe("c");
    expect(controller.settled()).toBe(false);
  });

  test("a track destroyed by the answer to its request, or before a snap back, stays put", () => {
    const answered = setUp(
      () => {},
      (track) => track.destroy(),
    );

    answered.controller.navigate("c", "auto");
    expect(answered.left()).toBe(0);

    // The parent keeps "a", so a swipe to "b" glides back two frames after it rests.
    const refused = setUp(() => {});

    refused.swipeTo(100);
    refused.controller.destroy();
    refused.runFrames();
    expect(refused.left()).toBe(100);
  });

  // Safari on macOS snapped the track back mid-glide, and the retries never ended.
  test("a navigation the browser keeps sending back jumps, then gives up", () => {
    const { controller, behaviors, swipeTo, left } = setUp(() => {});

    controller.navigate("c", "smooth");
    behaviors.length = 0;

    for (let time = 0; time < 5; time += 1) swipeTo(0);

    expect(behaviors).toEqual(["smooth", "instant"]);
    expect(left()).toBe(0);
    expect(controller.navigationTarget()).toBeNull();
  });

  test("a short glide leaves the mounted window alone until the track rests", () => {
    const committed: TrackAction[] = [];

    const { controller, listeners, asked, sent, swipeTo } = setUp((action) => {
      committed.push(action);
    });

    controller.navigate("c", "smooth");

    for (let time = 0; time < 3; time += 1) listeners.get("scroll")?.();

    expect(asked).toContain("c");
    expect(committed).toEqual([{ type: "navigation-started", itemId: "c", centredId: "a" }]);

    swipeTo(200);
    expect(sent).toEqual([{ type: "track-scrolled", itemId: "c" }, { type: "track-settled" }]);

    // A swipe has no destination, so the window follows it.
    swipeTo(100);
    expect(committed.at(-1)).toEqual({ type: "track-scrolled", itemId: "b" });
  });

  test("announces an item by its position, and nothing once it is gone", () => {
    expect(announcementFor(ids, "b", defaultAnnouncement)).toBe("Image 2 of 3");
    expect(announcementFor(ids, "z", defaultAnnouncement)).toBe("");
    expect(announcementFor(ids, null, defaultAnnouncement)).toBe("");
  });
});
