// The browser history an open viewer keeps (MAR-33): one entry while it is open, so Back
// closes it, and optionally the active item in a search parameter. Plain functions, so the
// unit project covers every case without a browser.

/**
 * The viewer's history entry. One kept in place is the page's own entry, taken over by a
 * shared link: browsers skip an entry a page adds before anyone has interacted with it.
 */
export type HistoryEntry = { itemId: string; inPlace?: boolean };

/** What the viewer's history entry needs after the viewer opened, moved to another item, or closed. */
export type HistoryStep = "pushState" | "replaceState" | "back" | "release" | "none";

/**
 * An opening adds one entry, a move to another item rewrites it rather than adding another,
 * and a close leaves it the way Back would, or releases an entry kept in place. Only an
 * opening or a close (`toggled`) adds or leaves one: a late move must not add an entry after
 * Back has left it, nor release a shared link's entry while a parent decides on its opening.
 */
export function historyStep(
  open: boolean,
  entry: HistoryEntry | null,
  activeId: string | null,
  toggled: boolean,
): HistoryStep {
  if (!toggled && (!open || entry === null)) return "none";

  if (!open) return entry === null ? "none" : entry.inPlace ? "release" : "back";

  if (entry === null) return "pushState";

  return entry.itemId === activeId ? "none" : "replaceState";
}

/** What arriving on a history entry asks of the viewer: Back, Forward, or a reload. */
export type ArrivalStep = "close" | "open" | "none";

export function arrivalStep(open: boolean, onEntry: boolean): ArrivalStep {
  if (open && !onEntry) return "close";

  if (!open && onEntry) return "open";

  return "none";
}

/** The item a URL links to, or null with no parameter, or a missing or empty one. */
export function linkedItem(href: string, param: string | undefined): string | null {
  return param === undefined ? null : new URL(href).searchParams.get(param) || null;
}

/** The URL with `param` naming `itemId`, or without it for null. Other parameters and the hash stay. */
export function linkTo(href: string, param: string | undefined, itemId: string | null): string {
  const url = new URL(href);

  if (param === undefined) return url.href;

  if (itemId === null) url.searchParams.delete(param);
  else url.searchParams.set(param, itemId);

  return url.href;
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
