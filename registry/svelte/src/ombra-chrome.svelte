<!--
@component
A region of controls a tap on the photo hides, and a second tap shows. While it is hidden it stays in
the tab order: focus inside it shows it again. Ombra's CSS fades it without changing its box.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & { children?: Snippet };

  let { children, ...props }: Props = $props();
</script>

<div {...props} data-slot="ombra-chrome">{@render children?.()}</div>
