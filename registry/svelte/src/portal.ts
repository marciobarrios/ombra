/**
 * Moves an element to the end of the body, where no ancestor can clip it or put it in a stacking
 * context. Svelte removes a block by walking its nodes in place, so a comment keeps the element's
 * place, and the element goes back there before it is removed.
 */
export function portal(element: HTMLElement): () => void {
  const home = document.createComment("");

  element.before(home);
  document.body.append(element);

  return () => {
    if (home.isConnected) home.before(element);
    else element.remove();

    home.remove();
  };
}
