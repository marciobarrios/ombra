/** @jsxImportSource @solidjs/web */
import { OmbraGallery } from "@ombra/solid/ombra-gallery";
import { createSignal, onSettled } from "solid-js";

import type { HarnessAction } from "../root/harness-actions";
import { harnessReducer, initialHarness, initialItems } from "../root/harness-state";
import { SolidPayloadBench } from "./solid-payload-bench";

/** The `/spike/root` bench's galleries on the Solid root, with the same parent state and test IDs. */
export function SolidRootHarness() {
  const [harness, setHarness] = createSignal(initialHarness);

  const dispatch = (action: HarnessAction) => {
    setHarness((state) => harnessReducer(state, action));
  };

  const controlled = () => harness().controlled;
  const free = () => harness().free;
  const activeOnly = () => harness().activeOnly;

  // The viewer is modal, so tests reach the parent through this rather than page buttons.
  onSettled(() => {
    window.ombraHarness = { dispatch };

    return () => {
      delete window.ombraHarness;
    };
  });

  return (
    <div class="grid gap-12">
      <section data-testid="controlled">
        <output
          data-testid="controlled-readout"
          data-open={String(controlled().open)}
          data-active={controlled().activeId ?? ""}
          data-open-asks={JSON.stringify(controlled().openAsks)}
          data-active-asks={JSON.stringify(controlled().activeAsks)}
        >
          {`Controlled: open ${String(controlled().open)}, active ${controlled().activeId ?? "none"}`}
        </output>
        <OmbraGallery
          items={controlled().items}
          morph="fade"
          open={controlled().open}
          onOpenChange={(open) => {
            dispatch({ type: "open-change-asked", section: "controlled", open });
          }}
          activeId={controlled().activeId}
          onActiveIdChange={(itemId) => {
            dispatch({ type: "active-change-asked", section: "controlled", itemId });
          }}
        />
      </section>

      <section data-testid="free">
        <output
          data-testid="free-readout"
          data-open-asks={JSON.stringify(free().openAsks)}
          data-active-asks={JSON.stringify(free().activeAsks)}
        >
          {`Uncontrolled: ${free().items.length} items`}
        </output>
        <OmbraGallery
          items={free().items}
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

      <section data-testid="active-only">
        <output data-testid="active-only-readout" data-active={activeOnly().activeId ?? ""}>
          {`Controlled item, answered later: ${activeOnly().activeId ?? "none"}`}
        </output>
        <OmbraGallery
          items={initialItems}
          morph="fade"
          activeId={activeOnly().activeId}
          onActiveIdChange={(itemId) => {
            window.setTimeout(() => {
              dispatch({ type: "parent-selected", section: "activeOnly", activeId: itemId });
            }, 200);
          }}
        />
      </section>

      <section data-testid="payload">
        <SolidPayloadBench />
      </section>
    </div>
  );
}
