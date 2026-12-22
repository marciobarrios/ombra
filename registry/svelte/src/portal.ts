/**
 * Moves an element to the end of the body, where no ancestor can clip it or put it in a stacking
 * context. Give it a parent that stays in place: Svelte removes a block by walking its nodes where
 * they were, so a moved element cannot be one of the block's own.
 */
export function portal(element: HTMLElement): () => void {
  document.body.append(element);

  return () => {
    element.remove();
  };
}
