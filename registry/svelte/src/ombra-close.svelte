<!--
@component
Closes the viewer. Give it visible text or an `aria-label` in the reader's language.
-->
<script lang="ts">
  import { DialogClose } from "@ui-sdk/svelte/dialog";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  type Props = Omit<HTMLButtonAttributes, "children" | "value"> & { children?: Snippet };

  let { class: className, children: content, ...props }: Props = $props();
</script>

<DialogClose {...props}>
  {#snippet render({ props: part })}
    <button
      {...part}
      data-slot="ombra-close"
      class={cn(
        "inline-flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current disabled:opacity-30",
        className,
      )}
    >
      {@render content?.()}
    </button>
  {/snippet}
</DialogClose>
