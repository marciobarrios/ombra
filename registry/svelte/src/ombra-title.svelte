<!--
@component
The dialog's name. Add `sr-only` to name it without showing the text.
-->
<script lang="ts">
  import { DialogTitle } from "@ui-sdk/svelte/dialog";
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  type Props = Omit<HTMLAttributes<HTMLHeadingElement>, "children"> & { children?: Snippet };

  let { children: content, ...props }: Props = $props();
</script>

<DialogTitle {...props}>
  {#snippet render({ props: part })}
    <h2 {...part} data-slot="ombra-title">{@render content?.()}</h2>
  {/snippet}
</DialogTitle>
