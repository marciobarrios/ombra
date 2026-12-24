<!--
@component
The active photo's caption. It is the dialog's description, and one line tall, so a longer caption is
cut instead of pushing the photo or the controls.
-->
<script lang="ts">
  import { DialogDescription } from "@ui-sdk/svelte/dialog";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  type Props = Omit<HTMLAttributes<HTMLElement>, "children"> & {
    /**
     * Whether this caption describes the dialog. A second visible copy, such as one in each slide,
     * passes false: a dialog has one description.
     */
    described?: boolean;
    children?: Snippet;
  };

  let { described = true, class: className, children: content, ...props }: Props = $props();

  // Overflow stays hidden: Safari requires a scrollable caption to be keyboard-focusable.
  const classes = $derived(
    cn(
      "box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80",
      className,
    ),
  );
</script>

{#if described}
  <DialogDescription {...props}>
    {#snippet render({ props: part })}
      <div {...part} data-slot="ombra-caption" class={classes}>{@render content?.()}</div>
    {/snippet}
  </DialogDescription>
{:else}
  <div {...props} data-slot="ombra-caption" class={classes}>{@render content?.()}</div>
{/if}
