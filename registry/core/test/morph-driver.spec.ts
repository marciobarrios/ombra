import { expect, test } from "@playwright/test";

import type { GalleryAction } from "../src/gallery-state";
import { createMorphDriver } from "../src/morph-driver";
import type { MorphSettings } from "../src/morph-driver";

// The browser runs a view transition's update later, and an asynchronous framework commits it later
// still, so each step has to check that its morph is still the current one (MAR-297).

/** The little of an element that a view transition touches, laid out as a 100 px square. */
function fakeElement() {
  const names = new Map<string, string>();

  const style = {
    setProperty: (name: string, value: string) => void names.set(name, value),
    removeProperty: (name: string) => void names.delete(name),
  };

  const rect = { x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 };

  // The unit project has no DOM, so this stands in for the few members the driver reads.
  const element: HTMLElement = Object.assign(Object.create(null), {
    style,
    isConnected: true,
    parentElement: null,
    getClientRects: () => [rect],
    getBoundingClientRect: () => rect,
    setAttribute: () => {},
    removeAttribute: () => {},
  });

  return {
    element,
    named: () => names.has("view-transition-name"),
  };
}

function setUp(commit: (action: GalleryAction) => void | Promise<void>) {
  const updates: (() => void | Promise<void>)[] = [];
  const never = new Promise<undefined>(() => {});
  const trigger = fakeElement();
  const hero = fakeElement();

  const closed: MorphSettings = {
    phase: "closed",
    ids: ["a"],
    index: 0,
    engine: "vt",
    fallback: "off",
    reduced: false,
    slow: false,
    spring: false,
  };

  const settings = { current: closed };

  Object.assign(globalThis, {
    document: {
      hidden: false,
      documentElement: fakeElement().element,
      addEventListener: () => {},
      removeEventListener: () => {},
      startViewTransition: (update: () => void | Promise<void>) => {
        updates.push(update);

        return { ready: never, finished: never, skipTransition: () => {} };
      },
    },
    window: { addEventListener: () => {}, removeEventListener: () => {} },
    getComputedStyle: () => ({ transform: "none", rotate: "none" }),
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
  });

  const driver = createMorphDriver({
    settings,
    parts: {
      current: {
        triggerFor: () => ({ element: trigger.element, media: trigger.element }),
        mediaFor: () => ({ element: hero.element, width: 100, height: 100 }),
        slideFor: () => null,
        zoomFor: () => null,
        slides: () => null,
        revealItem: () => null,
        requestOpen: () => false,
        requestClose: () => {},
      },
    },
    send: () => {},
    commit,
    zoomHome: () => {},
  });

  return { driver, settings, updates, trigger, hero };
}

test.describe("morph driver", () => {
  test("names the photo only once an asynchronous commit shows it", async () => {
    let shown = () => {};
    const { driver, updates, trigger, hero } = setUp(() => new Promise((done) => (shown = done)));

    expect(driver.open("a", { reason: "trigger" })).toBe(true);
    expect(trigger.named()).toBe(true);

    const update = updates[0]?.();

    expect([trigger.named(), hero.named()]).toEqual([false, false]);
    shown();
    await update;
    expect([trigger.named(), hero.named()]).toEqual([false, true]);
  });

  test("a transition still queued when the viewer unmounts never opens the gallery", () => {
    const commits: GalleryAction[] = [];
    const { driver, updates, trigger } = setUp((action) => void commits.push(action));

    driver.open("a", { reason: "trigger" });
    driver.destroy();
    void updates[0]?.();

    expect(commits).toEqual([]);
    expect(trigger.named()).toBe(false);
  });

  test("a transition queued before a Strict Mode remount still opens the gallery", () => {
    const commits: GalleryAction[] = [];
    const { driver, updates, trigger } = setUp((action) => void commits.push(action));

    driver.open("a", { reason: "trigger" });
    driver.destroy();
    expect(trigger.named()).toBe(false);
    driver.run("closed");
    expect(trigger.named()).toBe(true);
    void updates[0]?.();

    expect(commits).toEqual([{ type: "open-requested", itemId: "a", restart: false }]);
  });

  test("a second close request does not restart a close whose commit is pending", () => {
    const { driver, settings, updates } = setUp(() => new Promise(() => {}));

    settings.current = { ...settings.current, phase: "open" };
    Object.assign(globalThis.window, { innerWidth: 400, innerHeight: 400 });
    driver.close();
    driver.close();

    expect(updates).toHaveLength(1);
  });

  test("a view transition close returns focus to the thumbnail", () => {
    const { driver, settings, updates, trigger } = setUp(() => {
      settings.current = { ...settings.current, phase: "closed" };
      driver.run("closed");

      return new Promise(() => {});
    });

    let focused = 0;

    settings.current = { ...settings.current, phase: "open" };
    Object.assign(trigger.element, { focus: () => void (focused += 1) });
    Object.assign(globalThis.window, { innerWidth: 400, innerHeight: 400 });
    driver.close();
    Object.assign(globalThis, { requestAnimationFrame: (frame: () => void) => void frame() });
    void updates[0]?.();

    expect(focused).toBe(1);
  });
});
