/** Where the reader is on the page, shared by the index beside it and the quick start's steps. */

/** Calls back when the page scrolls or changes size, for `useSyncExternalStore`. */
export function subscribeToReading(changed: () => void): () => void {
  const options = { passive: true };

  window.addEventListener("scroll", changed, options);
  window.addEventListener("resize", changed, options);
  window.addEventListener("hashchange", changed);

  return () => {
    window.removeEventListener("scroll", changed);
    window.removeEventListener("resize", changed);
    window.removeEventListener("hashchange", changed);
  };
}

/** The last of these elements whose top has passed the line, or the first when none has. */
export function lastAbove(ids: readonly string[], line: number): string | null {
  let current: string | null = ids[0] ?? null;

  for (const id of ids) {
    const element = document.getElementById(id);

    if (element && element.getBoundingClientRect().top <= line) current = id;
  }

  return current;
}

export function atPageEnd(): boolean {
  return (
    Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2
  );
}
