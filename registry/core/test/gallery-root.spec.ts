import { expect, test } from "@playwright/test";

import { activeFor, createGalleryRoot, documentOrder, firstConnected } from "../src/gallery-root";
import type { RootDriver, RootProps } from "../src/gallery-root";
import type { GalleryAction } from "../src/gallery-state";

// The parts registry and the requests used to live in `OmbraRoot`. In the core, a host with no
// framework gets the same order, the same parts and the same answers to a controlled parent
// (MAR-727).

const FOLLOWING = 4;
const PRECEDING = 2;

/** An element at `position` in document order. */
function node(position: number, isConnected = true): HTMLElement {
  return Object.assign(Object.create(null), {
    position,
    isConnected,
    compareDocumentPosition: (other: { position: number }) =>
      other.position > position ? FOLLOWING : PRECEDING,
  });
}

test("items with a node sort by document position, then the rest in registration order", () => {
  const order = documentOrder([
    { itemId: "loose-1", node: null },
    { itemId: "c", node: node(3) },
    { itemId: "a", node: node(1) },
    { itemId: "loose-2", node: null },
    { itemId: "b", node: node(2) },
  ]);

  expect(order).toEqual(["a", "b", "c", "loose-1", "loose-2"]);
});

test("the first connected part of an item is the earliest on the page", () => {
  const late = { itemId: "a", element: node(5) };
  const early = { itemId: "a", element: node(2) };
  const gone = { itemId: "a", element: node(1, false) };
  const other = { itemId: "b", element: node(0) };

  expect(firstConnected([late, gone, other, early], "a")).toBe(early);
  expect(firstConnected([gone], "a")).toBeNull();
});

test("a removed active item falls back to its neighbour, and an unknown one to the first", () => {
  const before = ["a", "b", "c"];
  const shown = activeFor("b", before, null);

  expect(shown.activeId).toBe("b");

  const removed = activeFor("b", ["a", "c"], shown.seen);

  expect(removed.activeId).toBe("c");
  expect(removed.seen).toBe(shown.seen);
  expect(activeFor("x", before, null).activeId).toBe("a");
  expect(activeFor(null, [], null).activeId).toBeNull();

  // Seen again in the same collection, the record stays as it was.
  expect(activeFor("b", before, shown.seen).seen).toBe(shown.seen);
});

function gallery(controlled: Partial<RootProps>) {
  const calls: string[] = [];
  const sent: GalleryAction[] = [];

  const driver: RootDriver = {
    open: (itemId) => {
      calls.push(`open ${itemId}`);

      return true;
    },
    close: () => void calls.push("close"),
  };

  const props = {
    current: {
      controlledOpen: false,
      controlledActive: false,
      controlledPayload: false,
      onOpenChange: (open: boolean) => void calls.push(`open-change ${open}`),
      onActiveIdChange: (itemId: string) => void calls.push(`active-change ${itemId}`),
      ...controlled,
    },
  };

  const root = createGalleryRoot({
    props,
    send: (action) => void sent.push(action),
    driver: { current: driver },
    owner: () => undefined,
    warn: (message) => void calls.push(`warn ${message}`),
  });

  for (const itemId of ["a", "b", "c"]) root.registerItem(itemId);

  root.flush();

  const render = (activeProp: string | null) => {
    root.rendered({
      phase: "closed",
      activeId: activeProp,
      payload: null,
      requested: activeProp,
      activeProp,
    });
    root.committed({
      phase: "closed",
      itemIds: ["a", "b", "c"],
      payload: null,
      open: undefined,
      defaultOpen: false,
      activeId: activeProp,
      activeProp,
    });
  };

  return { root, calls, sent, render };
}

test("a controlled parent that accepts the item opens on it, and one that answers another refuses", () => {
  const accepted = gallery({ controlledActive: true });

  accepted.render("a");
  expect(accepted.root.requestOpen("b")).toBe(true);
  expect(accepted.calls).toEqual(["active-change b"]);
  expect(accepted.root.answerWait("b")).toBeGreaterThan(0);

  accepted.render("b");
  expect(accepted.calls).toEqual(["active-change b", "open b", "open-change true"]);

  const refused = gallery({ controlledActive: true });

  refused.render("a");
  refused.root.requestOpen("b");
  refused.render("c");
  refused.render("b");
  expect(refused.calls).toEqual(["active-change b"]);
});

test("an uncontrolled active item changes at once, and an unknown one is not asked for", () => {
  const { root, calls, sent, render } = gallery({});

  render("a");
  root.requestActive("b");
  root.requestActive("b");
  root.requestActive("x");

  expect(root.latestActiveId()).toBe("b");
  expect(calls).toEqual(["active-change b"]);
  expect(sent.at(-1)).toEqual({ type: "active-changed", itemId: "b" });
  expect(root.requestOpen("x")).toBe(false);
  expect(calls.at(-1)).toBe('warn nothing is registered as "x", so it cannot open.');
});
