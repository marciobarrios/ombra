import { expect, test } from "@playwright/test";

import type { ChromeAction } from "../src/chrome-tap";
import type { Cell } from "../src/live";
import type { MorphSettings } from "../src/morph-driver";
import type { SlidesHandle } from "../src/slide-track";
import { createViewer, gestureReducer, initialGestures, navigateTo, stepFrom } from "../src/viewer";
import type { NavigationParts, ViewerParts } from "../src/viewer";

// The viewer's glue used to live in the React layer. In the core, a host with no framework gets
// the same navigation and the same resets (MAR-726).

const ids = ["a", "b", "c"];

function navigation(active: string | null, target: string | null, track = true) {
  const calls: string[] = [];

  const slides: SlidesHandle = Object.assign(Object.create(null), {
    navigationTarget: () => target,
    navigate: (itemId: string, behavior: ScrollBehavior) =>
      void calls.push(`navigate ${itemId} ${behavior}`),
  });

  const parts: NavigationParts = {
    itemIds: ids,
    slides: () => (track ? slides : null),
    latestActiveId: () => active,
    requestActive: (itemId) => void calls.push(`request ${itemId}`),
    resetZoom: () => void calls.push("reset zoom"),
  };

  return { parts, calls };
}

test("a step goes on from a smooth navigation's destination, not the active item", () => {
  const { parts, calls } = navigation("a", "b");

  stepFrom(parts, 1, "smooth");

  expect(calls).toEqual(["reset zoom", "navigate c smooth"]);
});

test("going to the item at rest does nothing, and without a track the item is asked for", () => {
  const resting = navigation("b", null);

  navigateTo(resting.parts, "b", "auto");
  expect(resting.calls).toEqual([]);

  const unmounted = navigation("a", null, false);

  navigateTo(unmounted.parts, "c", "auto");
  expect(unmounted.calls).toEqual(["request c"]);
});

test("making a viewer touches nothing, and an opening shows the chrome again", () => {
  const sent: ChromeAction[] = [];

  const settings: Cell<MorphSettings> = {
    current: {
      phase: "closed",
      ids,
      index: 0,
      engine: "flip",
      fallback: "off",
      reduced: false,
      slow: false,
      spring: false,
    },
  };

  const none = () => null;

  const parts: Cell<ViewerParts> = {
    current: {
      triggerFor: none,
      slideFor: none,
      mediaFor: none,
      zoomFor: none,
      slides: none,
      revealItem: none,
      requestOpen: () => false,
      requestClose: () => {},
      latestActiveId: () => "a",
      requestActive: () => {},
      zoomHintFor: () => undefined,
    },
  };

  // The unit project has no DOM: a viewer that reached for one here would throw.
  const viewer = createViewer({
    settings,
    parts,
    send: () => {},
    commit: () => {},
    chrome: { current: "hidden" },
    sendChrome: (action) => void sent.push(action),
    onZoomChange: () => {},
    onPullChange: () => {},
  });

  viewer.rendered("a");
  settings.current = { ...settings.current, phase: "open" };
  viewer.rendered("a");
  settings.current = { ...settings.current, phase: "opening" };
  viewer.rendered("a");

  expect(sent).toEqual([{ type: "chrome-reset" }, { type: "chrome-reset" }]);
  expect(viewer.trackHold()).toBe("free");
});

test("the gesture state changes only as the zoom or the pull crosses its line", () => {
  const zoomed = gestureReducer(initialGestures, { type: "zoom-entered" });

  expect(zoomed).toEqual({ zoomed: true, pulling: false });
  expect(gestureReducer(zoomed, { type: "zoom-entered" })).toBe(zoomed);
  // A tap ends a pull that never started.
  expect(gestureReducer(zoomed, { type: "pull-ended" })).toBe(zoomed);
  expect(gestureReducer(zoomed, { type: "zoom-left" })).toEqual(initialGestures);
  expect(gestureReducer(initialGestures, { type: "pull-started" })).toEqual({
    zoomed: false,
    pulling: true,
  });
});
