<!--
@component
The active item's position. Without children it shows `1 / 12`.
-->
<script lang="ts">
  import { activeIndex } from "@useombra/core/gallery-state";
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { useOmbraRoot } from "./ombra-context";

  type CounterState = {
    activeId: string | null;
    /** Zero-based position of the active item, or -1 when there is none. */
    index: number;
    /** One-based position of the active item, or 0 when there is none. */
    position: number;
    count: number;
  };

  type Props = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
    /** Formats the text from the position and count. */
    children?: Snippet<[CounterState]>;
  };

  let { children, ...props }: Props = $props();

  const context = useOmbraRoot();

  const counter = $derived.by((): CounterState => {
    const index = activeIndex(context.gallery);
    const { activeId, itemIds } = context.gallery;

    return { activeId, index, position: index + 1, count: itemIds.length };
  });
</script>

<span
  {...props}
  data-slot="ombra-counter"
  data-position={counter.position}
  data-count={counter.count}
  >{#if children}{@render children(counter)}{:else}{counter.position} / {counter.count}{/if}</span
>
