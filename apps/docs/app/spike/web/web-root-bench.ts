import type { OmbraRootElement } from "@ombra/web";

import { photos } from "../photos";
import type { HarnessAction } from "../root/harness-actions";
import { harnessReducer, initialHarness, initialItems } from "../root/harness-state";
import type { Harness } from "../root/harness-state";
import { mountGallery, titleViewer } from "./web-gallery";
import { feedHtml } from "./web-html";

const messages = [
  { id: "m1", photos: photos.slice(0, 2) },
  { id: "m2", photos: photos.slice(2, 5) },
];

/** The `/spike/root` bench's galleries on the elements, with the same parent state and test IDs. */
export function mountRootBench(host: HTMLElement): () => void {
  const stops: (() => void)[] = [];
  const paints: ((harness: Harness) => void)[] = [];
  let harness = initialHarness;

  const dispatch = (action: HarnessAction) => {
    harness = harnessReducer(harness, action);

    for (const paint of paints) paint(harness);
  };

  host.className = "grid gap-12";

  const addSection = (name: string) => {
    const section = document.createElement("section");
    const readout = document.createElement("output");
    const gallery = document.createElement("div");

    section.dataset.testid = name;
    readout.dataset.testid = `${name}-readout`;
    section.append(readout, gallery);
    host.append(section);

    return { readout, gallery };
  };

  const addGallery = (
    name: string,
    set: (root: OmbraRootElement) => void,
    paint: (
      harness: Harness,
      parts: {
        root: OmbraRootElement;
        readout: HTMLElement;
        setItems: (items: Harness["free"]["items"]) => void;
      },
    ) => void,
  ) => {
    const { readout, gallery } = addSection(name);
    const mounted = mountGallery(gallery, initialItems);

    if (!mounted) return;

    const { root, setItems, stop } = mounted;

    root.setAttribute("morph", "fade");
    set(root);
    stops.push(stop);

    const update = (next: Harness) => {
      paint(next, { root, readout, setItems });
    };

    update(harness);
    paints.push(update);
  };

  addGallery(
    "controlled",
    (root) => {
      root.addEventListener("ombra-open-change", ({ detail }) => {
        dispatch({ type: "open-change-asked", section: "controlled", open: detail.open });
      });
      root.addEventListener("ombra-active-id-change", ({ detail }) => {
        dispatch({ type: "active-change-asked", section: "controlled", itemId: detail.itemId });
      });
    },
    ({ controlled }, { root, readout, setItems }) => {
      readout.dataset.open = String(controlled.open);
      readout.dataset.active = controlled.activeId ?? "";
      readout.dataset.openAsks = JSON.stringify(controlled.openAsks);
      readout.dataset.activeAsks = JSON.stringify(controlled.activeAsks);
      readout.textContent = `Controlled: open ${String(controlled.open)}, active ${controlled.activeId ?? "none"}`;
      setItems(controlled.items);
      root.open = controlled.open;
      root.activeId = controlled.activeId;
    },
  );

  addGallery(
    "free",
    (root) => {
      root.setAttribute("default-active-id", initialItems[2]?.id ?? "");
      root.addEventListener("ombra-open-change", ({ detail }) => {
        dispatch({ type: "open-change-asked", section: "free", open: detail.open });
      });
      root.addEventListener("ombra-active-id-change", ({ detail }) => {
        dispatch({ type: "active-change-asked", section: "free", itemId: detail.itemId });
      });
    },
    ({ free }, { readout, setItems }) => {
      readout.dataset.openAsks = JSON.stringify(free.openAsks);
      readout.dataset.activeAsks = JSON.stringify(free.activeAsks);
      readout.textContent = `Uncontrolled: ${free.items.length} items`;
      setItems(free.items);
    },
  );

  addGallery(
    "active-only",
    (root) => {
      root.addEventListener("ombra-active-id-change", ({ detail }) => {
        window.setTimeout(() => {
          dispatch({ type: "parent-selected", section: "activeOnly", activeId: detail.itemId });
        }, 200);
      });
    },
    ({ activeOnly }, { root, readout }) => {
      readout.dataset.active = activeOnly.activeId ?? "";
      readout.textContent = `Controlled item, answered later: ${activeOnly.activeId ?? "none"}`;
      root.activeId = activeOnly.activeId;
    },
  );

  const feed = addSection("payload").gallery;

  feed.innerHTML = feedHtml(messages);

  const root = feed.querySelector("ombra-root");

  if (root) {
    root.itemIds = (messageId) =>
      messages.find(({ id }) => id === messageId)?.photos.map(({ id }) => id) ?? [];
    root.addEventListener("ombra-active-id-change", ({ detail }) => {
      (window.ombraActiveAsks ??= []).push(detail.itemId);
    });
    stops.push(titleViewer(root, photos));
  }

  // The viewer is modal, so tests reach the parent through this rather than page buttons.
  window.ombraHarness = { dispatch };

  return () => {
    delete window.ombraHarness;

    for (const stop of stops) stop();
  };
}
