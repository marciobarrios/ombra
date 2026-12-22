// Which full-size photos the viewer loads ahead of a swipe. The active photo always loads,
// first; its neighbours follow once it has, unless the connection asks to save data. A video
// loads less: the active one buffers, a neighbour fetches only its metadata, the rest nothing.

/** What the browser says about the connection. Chromium only; other browsers report nothing. */
export type ConnectionHint = {
  saveData?: boolean;
  effectiveType?: string;
};

/** How many photos on each side of the active one load ahead: 1, or 0 on a slow or saving connection. */
export function loadReach(hint: ConnectionHint | null | undefined): number {
  const saving =
    hint?.saveData || hint?.effectiveType === "slow-2g" || hint?.effectiveType === "2g";

  return saving ? 0 : 1;
}

/**
 * The items to load, in order: the active one, then the next, then the previous, each only
 * while it exists. An active index outside the list loads nothing.
 */
export function loadOrder<T>(items: readonly T[], active: number, reach: number): T[] {
  const current = items[active];

  if (current === undefined) return [];

  const order = [current];

  for (let step = 1; step <= reach; step += 1) {
    const next = items[active + step];
    const previous = items[active - step];

    if (next !== undefined) order.push(next);

    if (previous !== undefined) order.push(previous);
  }

  return order;
}

/**
 * The `preload` of a video `distance` slides from the active one: `auto` on the active slide,
 * so playback can start as the open lands, `metadata` within `reach`, and `none` beyond it.
 */
export function videoPreload(distance: number, reach: number): "auto" | "metadata" | "none" {
  if (distance === 0) return "auto";

  return Math.abs(distance) <= reach ? "metadata" : "none";
}

/** The connection hint of this browser, read when a load starts so a change is picked up. */
export function connectionHint(): ConnectionHint | null {
  if (typeof navigator === "undefined") return null;

  // SAFETY: `connection` is the Network Information API, missing outside Chromium; the
  // optional field covers that, and only the two fields read here are typed.
  const connection = (navigator as Navigator & { connection?: ConnectionHint }).connection;

  return connection ?? null;
}

/** A photo's full-size file. */
export type LoadablePhoto = { id: string; src: string; srcSet: string };

/**
 * Decodes the full-size file of the active photo off screen, then its neighbours', so they never
 * compete with it. `decoded` hears of each once it can paint: a viewer that swaps it in only then
 * never gives a thumbnail up for a blank box. Returns the stop.
 */
export function loadAhead(
  items: readonly LoadablePhoto[],
  active: number,
  isDecoded: (id: string) => boolean,
  decoded: (id: string) => void,
): () => void {
  let stopped = false;

  const load = (item: LoadablePhoto): Promise<void> => {
    if (isDecoded(item.id)) return Promise.resolve();

    const loader = new Image();

    loader.sizes = "100vw";
    loader.srcset = item.srcSet;
    loader.src = item.src;

    return loader.decode().then(
      () => {
        if (!stopped) decoded(item.id);
      },
      // A file that fails keeps the thumbnail.
      () => undefined,
    );
  };

  const [current, ...neighbours] = loadOrder(items, active, loadReach(connectionHint()));

  if (current) {
    void load(current).then(() => {
      if (stopped) return;

      for (const item of neighbours) void load(item);
    });
  }

  return () => {
    stopped = true;
  };
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
