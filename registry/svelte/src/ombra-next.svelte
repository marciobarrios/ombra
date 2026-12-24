<!--
@component
Goes to the next item. Disabled on the last. Give it visible text or an `aria-label` in the reader's
language.
-->
<script lang="ts">
  import { activeIndex } from "@useombra/core/gallery-state";
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  import OmbraAction from "./ombra-action.svelte";
  import { useOmbraRoot } from "./ombra-context";

  let props: Omit<HTMLButtonAttributes, "children"> & { children?: Snippet } = $props();

  const context = useOmbraRoot();
  const index = $derived(activeIndex(context.gallery));
</script>

<OmbraAction
  {...props}
  slot="ombra-next"
  off={index < 0 || index >= context.gallery.itemIds.length - 1}
  onpress={() => {
    context.step(1);
  }}
/>
