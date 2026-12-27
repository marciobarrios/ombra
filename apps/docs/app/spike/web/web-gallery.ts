import type { OmbraRootElement } from "@useombra/web";

import type { SpikePhoto } from "../photos";

/** Keeps the title of a viewer the page composed on the active photo. Returns the stop. */
export function titleViewer(root: OmbraRootElement, items: readonly SpikePhoto[]): () => void {
  // The viewer's elements stay the same from one opening to the next.
  const viewer = root.querySelector("ombra-portal > template");

  const title =
    viewer instanceof HTMLTemplateElement ? viewer.content.querySelector("ombra-title") : null;

  const paint = () => {
    if (title) title.textContent = items.find(({ id }) => id === root.activeId)?.alt ?? "";
  };

  root.addEventListener("ombra-render", paint);

  return () => {
    root.removeEventListener("ombra-render", paint);
  };
}
