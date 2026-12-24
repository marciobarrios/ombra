<!--
@component
Zooms the active photo out one step. Disabled while it rests at its fitted size. Give it visible text
or an `aria-label` in the reader's language.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  import OmbraAction from "./ombra-action.svelte";
  import { useOmbraViewer } from "./ombra-context";

  let props: Omit<HTMLButtonAttributes, "children"> & { children?: Snippet } = $props();

  const context = useOmbraViewer();
</script>

<OmbraAction {...props} slot="ombra-zoom-out" off={!context.zoomable || !context.zoomed} onpress={context.viewer.zoom.zoomOut} />
