"use client";

import { useEffect, useReducer } from "react";

import { OmbraGallery, OmbraGalleryGrid } from "../../../../../registry/ombra/ombra-gallery";
import { OmbraHistory } from "../../../../../registry/ombra/ombra-history";

import { harnessReducer, initialHarness, initialItems } from "./harness-state";
import { PayloadBench } from "./payload-bench";

export function RootHarness() {
  const [state, dispatch] = useReducer(harnessReducer, initialHarness);
  const { controlled, free, openOnly, vt, activeOnly } = state;

  // The viewer is modal, so tests reach the parent through this rather than page buttons.
  useEffect(() => {
    window.ombraHarness = { dispatch };

    return () => {
      delete window.ombraHarness;
    };
  }, []);

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-12 sm:px-8">
      <h1 className="text-2xl text-foreground">OmbraRoot test bench</h1>

      <section data-testid="controlled" className="grid gap-4">
        <h2 className="text-lg text-foreground">Controlled</h2>
        <output
          data-testid="controlled-readout"
          data-open={String(controlled.open)}
          data-active={controlled.activeId ?? ""}
          data-open-asks={JSON.stringify(controlled.openAsks)}
          data-active-asks={JSON.stringify(controlled.activeAsks)}
          className="font-mono text-xs text-foreground/70"
        >
          open {String(controlled.open)}, active {controlled.activeId ?? "none"}
        </output>
        <OmbraGallery
          items={controlled.items}
          morph="fade"
          open={controlled.open}
          onOpenChange={(open) => {
            dispatch({ type: "open-change-asked", section: "controlled", open });
          }}
          activeId={controlled.activeId}
          onActiveIdChange={(itemId) => {
            dispatch({ type: "active-change-asked", section: "controlled", itemId });
          }}
        />
      </section>

      <section data-testid="free" className="grid gap-4">
        <h2 className="text-lg text-foreground">Uncontrolled</h2>
        <output
          data-testid="free-readout"
          data-open-asks={JSON.stringify(free.openAsks)}
          data-active-asks={JSON.stringify(free.activeAsks)}
          className="font-mono text-xs text-foreground/70"
        >
          {free.items.length} items
        </output>
        <OmbraGallery
          items={free.items}
          morph="fade"
          defaultActiveId={initialItems[2]?.id}
          onOpenChange={(open) => {
            dispatch({ type: "open-change-asked", section: "free", open });
          }}
          onActiveIdChange={(itemId) => {
            dispatch({ type: "active-change-asked", section: "free", itemId });
          }}
        />
      </section>

      <section data-testid="open-only" className="grid gap-4">
        <h2 className="text-lg text-foreground">Controlled open, uncontrolled item</h2>
        <output
          data-testid="open-only-readout"
          data-open={String(openOnly.open)}
          data-open-asks={JSON.stringify(openOnly.openAsks)}
          className="font-mono text-xs text-foreground/70"
        >
          open {String(openOnly.open)}
        </output>
        <OmbraGallery
          items={initialItems}
          morph="fade"
          open={openOnly.open}
          onOpenChange={(open) => {
            dispatch({ type: "open-change-asked", section: "openOnly", open });
          }}
        />
      </section>

      <section data-testid="vt" className="grid gap-4">
        <h2 className="text-lg text-foreground">Controlled open, View Transition morphs</h2>
        <output
          data-testid="vt-readout"
          data-open={String(vt.open)}
          data-open-asks={JSON.stringify(vt.openAsks)}
          className="font-mono text-xs text-foreground/70"
        >
          open {String(vt.open)}
        </output>
        <OmbraGallery
          items={initialItems.slice(0, 3)}
          morph="vt"
          open={vt.open}
          onOpenChange={(open) => {
            dispatch({ type: "open-change-asked", section: "vt", open });
          }}
        />
      </section>

      <section data-testid="active-only" className="grid gap-4">
        <h2 className="text-lg text-foreground">Controlled item, answered later</h2>
        <output
          data-testid="active-only-readout"
          data-active={activeOnly.activeId ?? ""}
          className="font-mono text-xs text-foreground/70"
        >
          active {activeOnly.activeId ?? "none"}
        </output>
        {/* Like a parent that keeps the item in the URL: the answer lands a little later. */}
        <OmbraGallery
          items={initialItems}
          morph="fade"
          activeId={activeOnly.activeId}
          onActiveIdChange={(itemId) => {
            window.setTimeout(() => {
              dispatch({ type: "parent-selected", section: "activeOnly", activeId: itemId });
            }, 200);
          }}
        />
      </section>

      <section data-testid="history" className="grid gap-4">
        <h2 className="text-lg text-foreground">History entry and deep link</h2>
        {/* Back closes the viewer, and `?photo=<id>` opens it on that photo. */}
        <OmbraGallery items={initialItems}>
          <OmbraGalleryGrid />
          <OmbraHistory param="photo" />
        </OmbraGallery>
      </section>

      <section data-testid="payload" className="grid gap-4">
        <h2 className="text-lg text-foreground">One root, a gallery per message</h2>
        <PayloadBench />
      </section>

      <section data-testid="unmatched" className="grid gap-4">
        <h2 className="text-lg text-foreground">Initial item that does not exist</h2>
        {/* Logs a development warning, then starts on the first photo. */}
        <OmbraGallery
          items={initialItems.slice(0, 2)}
          morph="fade"
          defaultActiveId="no-such-photo"
        />
      </section>

      <section data-testid="empty" className="grid gap-4">
        <h2 className="text-lg text-foreground">Empty, asked to open</h2>
        <OmbraGallery items={[]} open />
      </section>
    </main>
  );
}
