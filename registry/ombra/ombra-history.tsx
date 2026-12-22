"use client";

import { useCallback, useEffect, useId, useInsertionEffect, useRef } from "react";

import { isOpening } from "@useombra/core/gallery-state";
import { arrivalStep, historyStep, linkTo, linkedItem } from "@useombra/core/history-entry";
import type { HistoryEntry } from "@useombra/core/history-entry";

import { REQUEST_LAPSE_MS, useOmbraRoot } from "./ombra-root";

export type OmbraHistoryProps = {
  /**
   * The search parameter that names the active item, such as `photo` for `?photo=harbour`. A
   * URL with it opens the viewer on that item. Without it, opening still adds a history entry,
   * so Back closes the viewer, but the URL stays the same. Give each gallery on a page its own.
   */
  param?: string;
};

/** How long the active item rests before the URL follows it, in ms. */
const REWRITE_DELAY_MS = 300;

/** What the viewer keeps on its history entry: the entry, and which instance wrote it. */
type Entry = HistoryEntry & { tag: string };

/** The viewer's entry, when the current history entry is one of this instance's. */
function currentEntry(tag: string): Entry | null {
  // SAFETY: `history.state` is whatever a script stored. The viewer stores an `Entry` under
  // `ombra`, and an entry is trusted only when its tag matches this instance's.
  const entry = (window.history.state as { ombra?: Entry | null } | null)?.ombra;

  return entry?.tag === tag ? entry : null;
}

/**
 * Gives the viewer a history entry while it is open, so the browser's Back closes it with its
 * morph, and Forward opens it again. With `param`, the URL names the active item: a move to
 * another item rewrites the entry rather than adding one, and a page loaded with that URL opens
 * on the item in place: closing it removes the item from the URL. Render it inside
 * `OmbraRoot` or `OmbraGallery`. It renders nothing, and works with the Next.js App Router,
 * whose router follows these entries, as well as with no router at all.
 */
export function OmbraHistory({ param }: OmbraHistoryProps) {
  const root = useOmbraRoot();
  const id = useId();
  const tag = param ?? id;
  const open = isOpening(root.state.phase);
  const { activeId, itemIds } = root.state;
  const live = useRef({ root, open, activeId });
  // Set while a Back the viewer started is on its way, so nothing is written before it lands.
  const leaving = useRef(false);
  const started = useRef(false);
  const linkLapse = useRef(0);

  useInsertionEffect(() => {
    live.current = { root, open, activeId };
  });

  /** Writes the viewer's entry for `itemId`, or a plain entry for null. */
  const write = useCallback(
    (how: "pushState" | "replaceState", itemId: string | null, inPlace = false) => {
      const ombra: Entry | null = itemId === null ? null : { tag, itemId, inPlace };

      // A plain object: the Next.js App Router copies its own fields onto it.
      window.history[how]({ ombra }, "", linkTo(window.location.href, param, itemId));
    },
    [param, tag],
  );

  /** Brings the entry up to date. Only an opening or a close adds or leaves one. */
  const sync = useCallback(
    (toggled: boolean) => {
      if (leaving.current || !started.current) return;

      const { open: isOpen, activeId: itemId } = live.current;
      const entry = currentEntry(tag);
      const step = historyStep(isOpen, entry, itemId, toggled);

      if (step === "back") {
        leaving.current = true;
        window.history.back();
      } else if (step === "release") {
        write("replaceState", null);
      } else if (step !== "none") {
        write(step, itemId, entry?.inPlace);
      }
    },
    [tag, write],
  );

  /**
   * A parent that declines an opening on a shared link's entry leaves the page's entry its
   * own again, so a later opening adds an entry that Back closes.
   */
  const releaseIfDeclined = useCallback(() => {
    window.clearTimeout(linkLapse.current);
    linkLapse.current = window.setTimeout(() => {
      if (!live.current.open && currentEntry(tag)?.inPlace) write("replaceState", null);
    }, REQUEST_LAPSE_MS);
  }, [tag, write]);

  /** Back, Forward, or a reload onto the viewer's entry. */
  const arrive = useCallback(() => {
    const { root: current, open: isOpen } = live.current;
    const entry = currentEntry(tag);
    const step = arrivalStep(isOpen, entry !== null);

    // The close morph runs as it does for the close button. Its phase change syncs the entry.
    if (step === "close") return current.requestClose();

    if (step === "none") return sync(false);

    const itemId = linkedItem(window.location.href, param) ?? entry?.itemId ?? null;

    // An item that has left the collection reads as closed, and the entry becomes a plain one.
    if (
      itemId === null ||
      !current.state.itemIds.includes(itemId) ||
      !current.requestOpen(itemId, { reason: "programmatic" })
    ) {
      write("replaceState", null);
    } else if (entry?.inPlace) {
      releaseIfDeclined();
    }
  }, [param, tag, sync, write, releaseIfDeclined]);

  // Opening and closing update the entry at once.
  useEffect(() => {
    sync(true);
  }, [sync, open]);

  // A move to another item rewrites it once the item rests: browsers limit how often a page
  // may rewrite its history, and a held arrow key moves several items a second.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      sync(false);
    }, REWRITE_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [sync, activeId]);

  // The first time the items are known, a linked item opens.
  useEffect(() => {
    if (started.current || itemIds.length === 0) return;

    started.current = true;

    const linked = linkedItem(window.location.href, param);

    if (linked === null || currentEntry(tag) !== null) return arrive();

    // A shared link opens in place: browsers skip an entry a page adds before anyone has
    // interacted with it, so the page's own entry becomes the viewer's, and a close removes
    // the item from the URL. An unknown item reads as closed.
    const known =
      itemIds.includes(linked) && live.current.root.requestOpen(linked, { reason: "programmatic" });

    write("replaceState", known ? linked : null, true);

    if (known) releaseIfDeclined();
  }, [itemIds, param, tag, arrive, write, releaseIfDeclined]);

  useEffect(
    () => () => {
      window.clearTimeout(linkLapse.current);
    },
    [],
  );

  useEffect(() => {
    const onPopState = () => {
      if (!started.current) return;

      // The Back the viewer's own close started has landed.
      if (leaving.current) {
        leaving.current = false;

        return sync(true);
      }

      arrive();
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [arrive, sync]);

  return null;
}

// From Ombra 0.1.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
