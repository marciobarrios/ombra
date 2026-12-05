import { expect, test } from "@playwright/test";

import { arrivalStep, historyStep, linkTo, linkedItem } from "../registry/ombra/history-entry";

// MAR-33: one history entry while the viewer is open, and the active item in the URL.
test.describe("history entry", () => {
  test("an opening adds one entry, a move rewrites it, and a close goes back off it", () => {
    expect(historyStep(true, null, "road", true)).toBe("pushState");
    expect(historyStep(true, { itemId: "road" }, "road", false)).toBe("none");
    expect(historyStep(true, { itemId: "road" }, "ridge", false)).toBe("replaceState");
    expect(historyStep(false, { itemId: "ridge" }, "ridge", true)).toBe("back");
    expect(historyStep(false, null, "ridge", true)).toBe("none");
  });

  test("a late move never adds an entry, and a shared link's entry is released in place", () => {
    // Back has left the entry while a controlled parent still holds the viewer open.
    expect(historyStep(true, null, "ridge", false)).toBe("none");
    // A controlled parent has not answered a shared link's opening yet.
    expect(historyStep(false, { itemId: "road", inPlace: true }, "road", false)).toBe("none");
    expect(historyStep(true, { itemId: "road", inPlace: true }, "ridge", false)).toBe(
      "replaceState",
    );
    expect(historyStep(false, { itemId: "ridge", inPlace: true }, "ridge", true)).toBe("release");
  });

  test("Back off the entry closes, and Forward or a reload onto it opens", () => {
    expect(arrivalStep(true, false)).toBe("close");
    expect(arrivalStep(false, true)).toBe("open");
    expect(arrivalStep(true, true)).toBe("none");
    expect(arrivalStep(false, false)).toBe("none");
  });

  test("reads the linked item, and an empty parameter links nothing", () => {
    expect(linkedItem("https://a.dev/p?photo=road", "photo")).toBe("road");
    expect(linkedItem("https://a.dev/p?photo=", "photo")).toBeNull();
    expect(linkedItem("https://a.dev/p", "photo")).toBeNull();
    expect(linkedItem("https://a.dev/p?photo=road", undefined)).toBeNull();
  });

  test("sets and removes the parameter, keeping other parameters and the hash", () => {
    expect(linkTo("https://a.dev/p?q=1#top", "photo", "road")).toBe(
      "https://a.dev/p?q=1&photo=road#top",
    );
    expect(linkTo("https://a.dev/p?q=1&photo=road#top", "photo", null)).toBe(
      "https://a.dev/p?q=1#top",
    );
    expect(linkTo("https://a.dev/p?q=1", undefined, "road")).toBe("https://a.dev/p?q=1");
  });
});
