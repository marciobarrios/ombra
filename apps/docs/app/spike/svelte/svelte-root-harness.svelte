<!--
@component
The `/spike/root` bench's galleries on the Svelte root, with the same parent state and test IDs.
-->
<script lang="ts">
  import { onMount } from "svelte";

  import type { HarnessAction } from "../root/harness-actions";
  import { harnessReducer, initialHarness, initialItems } from "../root/harness-state";
  import { spikeRecipe } from "../vanilla/recipe";
  import SvelteGallery from "./svelte-gallery.svelte";
  import SveltePayloadBench from "./svelte-payload-bench.svelte";

  let harness = $state.raw(initialHarness);

  const dispatch = (action: HarnessAction) => {
    harness = harnessReducer(harness, action);
  };

  const { controlled, free, activeOnly } = $derived(harness);

  // The viewer is modal, so tests reach the parent through this rather than page buttons.
  onMount(() => {
    window.ombraHarness = { dispatch };

    return () => {
      delete window.ombraHarness;
    };
  });
</script>

<div class="grid gap-12">
  <section data-testid="controlled">
    <output
      data-testid="controlled-readout"
      data-open={String(controlled.open)}
      data-active={controlled.activeId ?? ""}
      data-open-asks={JSON.stringify(controlled.openAsks)}
      data-active-asks={JSON.stringify(controlled.activeAsks)}
    >
      Controlled: open {String(controlled.open)}, active {controlled.activeId ?? "none"}
    </output>
    <SvelteGallery
      recipe={spikeRecipe(controlled.items)}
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

  <section data-testid="free">
    <output
      data-testid="free-readout"
      data-open-asks={JSON.stringify(free.openAsks)}
      data-active-asks={JSON.stringify(free.activeAsks)}
    >
      Uncontrolled: {free.items.length} items
    </output>
    <SvelteGallery
      recipe={spikeRecipe(free.items)}
      morph="fade"
      defaultActiveId={initialItems[2]?.id ?? null}
      onOpenChange={(open) => {
        dispatch({ type: "open-change-asked", section: "free", open });
      }}
      onActiveIdChange={(itemId) => {
        dispatch({ type: "active-change-asked", section: "free", itemId });
      }}
    />
  </section>

  <section data-testid="active-only">
    <output data-testid="active-only-readout" data-active={activeOnly.activeId ?? ""}>
      Controlled item, answered later: {activeOnly.activeId ?? "none"}
    </output>
    <SvelteGallery
      recipe={spikeRecipe(initialItems)}
      morph="fade"
      activeId={activeOnly.activeId}
      onActiveIdChange={(itemId) => {
        window.setTimeout(() => {
          dispatch({ type: "parent-selected", section: "activeOnly", activeId: itemId });
        }, 200);
      }}
    />
  </section>

  <section data-testid="payload">
    <SveltePayloadBench />
  </section>
</div>
