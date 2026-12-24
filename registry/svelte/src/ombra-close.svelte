<!--
@component
Closes the viewer. Give it visible text or an `aria-label` in the reader's language.
-->
<script lang="ts">
  import { DialogClose } from "@ui-sdk/svelte/dialog";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  import { ACTION_CLASSES } from "./ombra-context";

  type Props = Omit<HTMLButtonAttributes, "children" | "value"> & { children?: Snippet };

  let { class: className, children: content, ...props }: Props = $props();
</script>

<DialogClose {...props}>
  {#snippet render({ props: part })}
    <button
      {...part}
      data-slot="ombra-close"
      class={cn(ACTION_CLASSES, className)}
    >
      {@render content?.()}
    </button>
  {/snippet}
</DialogClose>
