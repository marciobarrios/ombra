// The browser history an open viewer keeps (MAR-33): one entry while it is open, so Back
// closes it, and optionally the active item in a search parameter. Plain functions, so the
// unit project covers every case without a browser.

/** What the viewer's history entry needs after the viewer opened, moved to another item, or closed. */
export type HistoryStep = "pushState" | "replaceState" | "back" | "none";

/**
 * An opening adds one entry, a move to another item rewrites it rather than adding another,
 * and a close leaves it the way Back would.
 */
export function historyStep(
  open: boolean,
  onEntry: boolean,
  entryItem: string | null,
  activeId: string | null,
): HistoryStep {
  if (!open) return onEntry ? "back" : "none";

  if (!onEntry) return "pushState";

  return entryItem === activeId ? "none" : "replaceState";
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
