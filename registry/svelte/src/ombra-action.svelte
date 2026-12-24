<!--
@component
The button behind the viewer's controls. The caller's `onclick` runs first, and `preventDefault()`
in it cancels the control's own action.
-->
<script lang="ts">
  import { keepFocusInDialog } from "@useombra/core/focus-return";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  import { ACTION_CLASSES } from "./ombra-context";

  type Props = Omit<HTMLButtonAttributes, "children"> & {
    slot: string;
    /** The control has nothing to do. The caller's `disabled` turns it off too. */
    off?: boolean;
    onpress: () => void;
    /** Default classes, before the caller's. */
    classes?: string;
    children?: Snippet;
  };

  let {
    slot,
    off = false,
    onpress,
    classes = ACTION_CLASSES,
    class: className,
    disabled,
    onclick,
    onblur,
    children,
    ...props
  }: Props = $props();

  const inactive = $derived(off || disabled === true);
</script>

<button
  type="button"
  {...props}
  data-slot={slot}
  data-disabled={inactive ? "" : undefined}
  disabled={inactive}
  class={cn(classes, className)}
  onclick={(event) => {
    onclick?.(event);

    if (!event.defaultPrevented) onpress();
  }}
  onblur={(event) => {
    onblur?.(event);
    keepFocusInDialog(event.currentTarget, event.relatedTarget);
  }}
>
  {@render children?.()}
</button>
