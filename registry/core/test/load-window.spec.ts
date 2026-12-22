import { expect, test } from "@playwright/test";

import { loadAhead, loadOrder, loadReach, videoPreload } from "../src/load-window";

// MAR-24: the viewer loads the active photo first, then one neighbour on each side.
test.describe("load window", () => {
  const ids = ["a", "b", "c", "d", "e"];

  test("loads the active photo first, then the next and the previous", () => {
    expect(loadOrder(ids, 2, 1)).toEqual(["c", "d", "b"]);
  });

  test("stops at the ends of the list", () => {
    expect(loadOrder(ids, 0, 1)).toEqual(["a", "b"]);
    expect(loadOrder(ids, 4, 1)).toEqual(["e", "d"]);
    expect(loadOrder(["a"], 0, 1)).toEqual(["a"]);
  });

  test("loads nothing for an active index outside the list", () => {
    expect(loadOrder(ids, -1, 1)).toEqual([]);
    expect(loadOrder(ids, 5, 1)).toEqual([]);
  });

  test("reaches one photo each side, and none on a saving or 2G connection", () => {
    expect(loadReach(null)).toBe(1);
    expect(loadReach({ effectiveType: "4g" })).toBe(1);
    expect(loadReach({ effectiveType: "3g" })).toBe(1);
    expect(loadReach({ saveData: true, effectiveType: "4g" })).toBe(0);
    expect(loadReach({ effectiveType: "2g" })).toBe(0);
    expect(loadReach({ effectiveType: "slow-2g" })).toBe(0);
    expect(loadOrder(ids, 2, 0)).toEqual(["c"]);
  });

  // MAR-78: a video buffers only when active, and a neighbour fetches its metadata alone.
  test("buffers the active video, reads a neighbour's metadata and leaves the rest", () => {
    expect(videoPreload(0, 1)).toBe("auto");
    expect(videoPreload(1, 1)).toBe("metadata");
    expect(videoPreload(-1, 1)).toBe("metadata");
    expect(videoPreload(2, 1)).toBe("none");
    expect(videoPreload(Number.POSITIVE_INFINITY, 1)).toBe("none");
    expect(videoPreload(1, 0)).toBe("none");
    expect(videoPreload(0, 0)).toBe("auto");
  });
});

// The recipe's loader used to live in the React layer (MAR-728).
test.describe("loading ahead", () => {
  const photo = (id: string) => ({ id, src: `${id}.webp`, srcSet: `${id}.webp 1600w` });
  const photos = ["a", "b", "c"].map(photo);
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  /** An `Image` whose decodes wait for the test, by file. */
  class HeldImage {
    static held = new Map<string, { resolve: () => void; reject: () => void }>();
    src = "";
    srcset = "";
    sizes = "";

    decode() {
      return new Promise<void>((resolve, reject) => {
        HeldImage.held.set(this.src, { resolve, reject });
      });
    }
  }

  test.beforeEach(() => {
    HeldImage.held.clear();
    Object.assign(globalThis, { Image: HeldImage });
  });

  test.afterEach(() => {
    Reflect.deleteProperty(globalThis, "Image");
  });

  test("decodes the active photo, then its neighbours, and skips a decoded one", async () => {
    const decoded: string[] = [];
    const { held } = HeldImage;

    loadAhead(
      photos,
      1,
      (id) => id === "a",
      (id) => decoded.push(id),
    );
    expect([...held.keys()]).toEqual(["b.webp"]);

    // A photo that fails still lets its neighbours load.
    held.get("b.webp")?.reject();
    await settle();
    expect([...held.keys()]).toEqual(["b.webp", "c.webp"]);

    held.get("c.webp")?.resolve();
    await settle();
    expect(decoded).toEqual(["c"]);
  });

  test("reports and starts nothing once stopped", async () => {
    const decoded: string[] = [];
    const { held } = HeldImage;

    const stop = loadAhead(
      photos,
      0,
      () => false,
      (id) => decoded.push(id),
    );

    stop();
    held.get("a.webp")?.resolve();
    await settle();
    expect(decoded).toEqual([]);
    expect([...held.keys()]).toEqual(["a.webp"]);
  });
});
