"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useReducer, useSyncExternalStore } from "react";

import { matchesSearch } from "../../lib/search-match";
import type { SearchEntry, SearchGroup } from "../../lib/search-match";

type SearchState = { open: boolean };

type SearchEvent =
  | { type: "search-requested" }
  | { type: "shortcut-pressed" }
  | { type: "search-dismissed" }
  | { type: "result-chosen" };

function searchReducer(state: SearchState, event: SearchEvent): SearchState {
  switch (event.type) {
    case "search-requested":
      return state.open ? state : { open: true };
    case "shortcut-pressed":
      return { open: !state.open };
    case "search-dismissed":
    case "result-chosen":
      return state.open ? { open: false } : state;
  }
}

/** ⌘K or Ctrl K, with no other modifier. */
function isSearchShortcut(event: KeyboardEvent): boolean {
  return (
    event.key.toLowerCase() === "k" &&
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    !event.repeat
  );
}

function noSubscription(): () => void {
  return () => undefined;
}

/** The shortcut as the platform writes it. Unknown on the server, so the hint waits for hydration. */
function shortcutLabel(): string {
  return /mac|iphone|ipad/i.test(navigator.userAgent) ? "⌘K" : "Ctrl K";
}

function serverShortcutLabel(): string | null {
  return null;
}

/** Every docs page and section, filtered as you type. Opens from its button or ⌘K. */
export function DocsSearch({ groups }: { groups: readonly SearchGroup[] }) {
  const [state, dispatch] = useReducer(searchReducer, { open: false });
  const router = useRouter();
  const shortcut = useSyncExternalStore(noSubscription, shortcutLabel, serverShortcutLabel);
  const hintId = useId();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSearchShortcut(event)) return;

      event.preventDefault();
      dispatch({ type: "shortcut-pressed" });
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function choose(entry: SearchEntry) {
    dispatch({ type: "result-chosen" });
    router.push(entry.path);
  }

  return (
    <Dialog.Root
      open={state.open}
      onOpenChange={(open) => dispatch({ type: open ? "search-requested" : "search-dismissed" })}
    >
      <Dialog.Trigger
        aria-label="Search docs"
        className="inline-flex min-h-9 items-center gap-2 rounded-full border border-foreground/15 px-3 text-sm text-foreground/70 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <Search aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">Search</span>
        {shortcut ? (
          <kbd
            aria-hidden="true"
            className="hidden rounded border border-foreground/15 px-1.5 font-sans text-xs sm:inline"
          >
            {shortcut}
          </kbd>
        ) : null}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none dark:bg-black/60" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[max(4rem,12dvh)] pb-4">
          <Dialog.Popup
            aria-label="Search docs"
            className="flex max-h-[min(36rem,calc(100dvh-6rem))] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-foreground/10 bg-background text-foreground shadow-xl transition-[opacity,scale] duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <Autocomplete.Root
              open
              inline
              items={groups.map((group) => ({ ...group, items: group.entries }))}
              filter={matchesSearch}
              itemToStringValue={(entry: SearchEntry) => entry.title}
              autoHighlight="always"
              keepHighlight
            >
              <div className="flex items-center gap-2 border-b border-foreground/10 px-4">
                <Search aria-hidden="true" className="size-4 shrink-0 text-foreground/60" />
                <Autocomplete.Input
                  aria-label="Search docs"
                  aria-describedby={hintId}
                  placeholder="Search pages, sections and parts"
                  className="h-12 w-full bg-transparent text-base outline-none placeholder:text-foreground/50 sm:text-sm"
                />
                <Dialog.Close className="rounded border border-foreground/15 px-1.5 text-xs text-foreground/70 hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand">
                  Esc
                  <span className="sr-only"> to close the search</span>
                </Dialog.Close>
              </div>
              <span id={hintId} className="sr-only">
                Use the arrow keys to move through the results and Enter to open one.
              </span>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <Autocomplete.Empty className="px-4 py-8 text-sm text-foreground/70 empty:hidden">
                  No pages match.
                </Autocomplete.Empty>
                <Autocomplete.List className="py-2">
                  {(group: SearchGroup & { items: readonly SearchEntry[] }) => (
                    <Autocomplete.Group key={group.title} items={[...group.items]}>
                      <Autocomplete.GroupLabel className="px-4 pt-3 pb-1 text-xs font-medium text-foreground/70">
                        {group.title}
                      </Autocomplete.GroupLabel>
                      <Autocomplete.Collection>
                        {(entry: SearchEntry) => (
                          <Autocomplete.Item
                            key={entry.path}
                            value={entry}
                            onClick={() => choose(entry)}
                            className="mx-2 flex cursor-default flex-col gap-0.5 rounded-md px-2 py-2 select-none data-highlighted:bg-foreground/[0.07]"
                          >
                            <span className="text-sm font-medium">{entry.title}</span>
                            <span className="truncate text-xs text-foreground/70">
                              {entry.context}
                            </span>
                          </Autocomplete.Item>
                        )}
                      </Autocomplete.Collection>
                    </Autocomplete.Group>
                  )}
                </Autocomplete.List>
              </div>
            </Autocomplete.Root>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
