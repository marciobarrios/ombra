<!--
@component
Gives the viewer a history entry while it is open, so the browser's Back closes it with its
morph, and Forward opens it again. With `param`, the URL names the active item: a move to
another item rewrites the entry rather than adding one, and a page loaded with that URL opens
on the item in place: closing it removes the item from the URL. Render it inside `OmbraRoot`
or `OmbraGallery`. It renders nothing. In SvelteKit, pass `goto` from `$app/navigation` so the
entry is a shallow navigation; a Vite app leaves `goto` out and uses the History API.
-->
<script lang="ts">
  import { REQUEST_LAPSE_MS } from "@useombra/core/gallery-root";
  import { isOpening } from "@useombra/core/gallery-state";
  import { arrivalStep, historyStep, linkTo, linkedItem } from "@useombra/core/history-entry";
  import type { HistoryEntry } from "@useombra/core/history-entry";
  import { untrack } from "svelte";

  import { useOmbraRoot } from "./ombra-context";

  /**
   * SvelteKit's `goto` from `$app/navigation`. Pass it in a SvelteKit app so the entry is a shallow
   * navigation the router knows about. A Vite app leaves it out, and the part uses the History API.
   */
  type KitGoto = (
    url: string | URL,
    opts?: {
      replace?: boolean;
      shallow?: boolean;
      persistState?: boolean;
      state?: { ombra?: (HistoryEntry & { tag: string }) | null };
    },
  ) => Promise<void>;

  type Props = {
    /**
     * The search parameter that names the active item, such as `photo` for `?photo=harbour`. A
     * URL with it opens the viewer on that item. Without it, opening still adds a history entry,
     * so Back closes the viewer, but the URL stays the same. Give each gallery on a page its own.
     */
    param?: string;
    /** SvelteKit's `goto`. Omit it outside SvelteKit. */
    goto?: KitGoto;
  };

  let { param, goto }: Props = $props();

  const context = useOmbraRoot();
  const uid = $props.id();
  const tag = $derived(param ?? uid);
  const open = $derived(isOpening(context.gallery.phase));
  const activeId = $derived(context.gallery.activeId);
  const itemIds = $derived(context.gallery.itemIds);

  /** How long the active item rests before the URL follows it, in ms. */
  const REWRITE_DELAY_MS = 300;

  /** What the viewer keeps on its history entry: the entry, and which instance wrote it. */
  type Entry = HistoryEntry & { tag: string };

  // Set while a Back the viewer started is on its way, so nothing is written before it lands.
  let leaving = false;
  let started = false;
  let linkLapse = 0;

  // SvelteKit keeps its own object on `history.state`, so the entry is remembered by that index.
  const kitEntries = new Map<number, Entry | null>();

  // The entry `goto` is still writing, so a second sync does not add another one.
  let writing: Entry | null | undefined;

  let writeId = 0;

  /** The index SvelteKit stored on the current history entry, when this page uses `goto`. */
  function kitIndex(): number | null {
    // SAFETY: `history.state` is whatever a script stored. SvelteKit writes `historyIndex` under
    // `sveltekit:metadata`; anything else is treated as no index.
    const state = window.history.state as {
      "sveltekit:metadata"?: { historyIndex?: number };
    } | null;

    return state?.["sveltekit:metadata"]?.historyIndex ?? null;
  }

  /** The viewer's entry, when the current history entry is one of this instance's. */
  function currentEntry(): Entry | null {
    // SAFETY: `history.state` is whatever a script stored. The viewer stores an `Entry` under
    // `ombra`, and an entry is trusted only when its tag matches this instance's.
    const direct = (window.history.state as { ombra?: Entry | null } | null)?.ombra;

    if (direct?.tag === tag) return direct;

    if (writing !== undefined) return writing?.tag === tag ? writing : null;

    const index = kitIndex();
    const stored = index === null ? undefined : kitEntries.get(index);

    return stored?.tag === tag ? stored : null;
  }

  /** Writes the viewer's entry for `itemId`, or a plain entry for null. */
  function write(how: "pushState" | "replaceState", itemId: string | null, inPlace = false) {
    const ombra: Entry | null = itemId === null ? null : { tag, itemId, inPlace };
    const url = linkTo(window.location.href, param, itemId);

    if (goto) {
      const id = (writeId += 1);

      writing = ombra;

      void goto(url, {
        shallow: true,
        replace: how === "replaceState",
        persistState: true,
        state: { ombra },
      }).then(() => {
        const index = kitIndex();

        if (index !== null) kitEntries.set(index, ombra);

        if (id === writeId) writing = undefined;
      });

      return;
    }

    // A plain object: a router that follows these entries can copy its own fields onto it.
    window.history[how]({ ombra }, "", url);
  }

  /** Brings the entry up to date. Only an opening or a close adds or leaves one. */
  function sync(toggled: boolean) {
    if (leaving || !started) return;

    const isOpen = isOpening(context.gallery.phase);
    const itemId = context.gallery.activeId;
    const entry = currentEntry();
    const step = historyStep(isOpen, entry, itemId, toggled);

    if (step === "back") {
      leaving = true;
      window.history.back();
    } else if (step === "release") {
      write("replaceState", null);
    } else if (step !== "none") {
      write(step, itemId, entry?.inPlace);
    }
  }

  /**
   * A parent that declines an opening on a shared link's entry leaves the page's entry its
   * own again, so a later opening adds an entry that Back closes.
   */
  function releaseIfDeclined() {
    window.clearTimeout(linkLapse);
    linkLapse = window.setTimeout(() => {
      if (!isOpening(context.gallery.phase) && currentEntry()?.inPlace) write("replaceState", null);
    }, REQUEST_LAPSE_MS);
  }

  /** Back, Forward, or a reload onto the viewer's entry. */
  function arrive() {
    const isOpen = isOpening(context.gallery.phase);
    const entry = currentEntry();
    const step = arrivalStep(isOpen, entry !== null);

    // The close morph runs as it does for the close button. Its phase change syncs the entry.
    if (step === "close") return context.root.requestClose();

    if (step === "none") return sync(false);

    const itemId = linkedItem(window.location.href, param) ?? entry?.itemId ?? null;

    // An item that has left the collection reads as closed, and the entry becomes a plain one.
    if (
      itemId === null ||
      !context.gallery.itemIds.includes(itemId) ||
      !context.root.requestOpen(itemId, { reason: "programmatic" })
    ) {
      write("replaceState", null);
    } else if (entry?.inPlace) {
      releaseIfDeclined();
    }
  }

  // Opening and closing update the entry at once.
  $effect(() => {
    void open;
    untrack(() => sync(true));
  });

  // A move to another item rewrites it once the item rests: browsers limit how often a page
  // may rewrite its history, and a held arrow key moves several items a second.
  $effect(() => {
    void activeId;

    const timer = window.setTimeout(() => {
      untrack(() => sync(false));
    }, REWRITE_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
    };
  });

  // The first time the items are known, a linked item opens. The open waits a task so UI SDK
  // can name each trigger before the morph hides the thumbnail that names it.
  $effect(() => {
    if (started || itemIds.length === 0) return;

    const timer = window.setTimeout(() => {
      started = true;

      untrack(() => {
        const linked = linkedItem(window.location.href, param);

        if (linked === null || currentEntry() !== null) return arrive();

        // A shared link opens in place: browsers skip an entry a page adds before anyone has
        // interacted with it, so the page's own entry becomes the viewer's, and a close removes
        // the item from the URL. An unknown item reads as closed.
        const known =
          itemIds.includes(linked) &&
          context.root.requestOpen(linked, { reason: "programmatic" });

        write("replaceState", known ? linked : null, true);

        if (known) releaseIfDeclined();
      });
    });

    return () => {
      window.clearTimeout(timer);
    };
  });

  $effect(() => () => {
    window.clearTimeout(linkLapse);
  });

  $effect(() => {
    const onPopState = () => {
      if (!started) return;

      // The Back the viewer's own close started has landed.
      if (leaving) {
        leaving = false;

        return sync(true);
      }

      arrive();
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  });
</script>
