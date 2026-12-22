<!--
@component
One item's snap box. It keeps its size while a photo is pulled, so the track never snaps under a
gesture. Never transform it: browsers take snap positions from the transformed box.
-->
<script lang="ts">
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { setOmbraSlide, useOmbraRoot, useOmbraTrack } from "./ombra-context";

  type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    /** The item this slide shows: the trigger's `itemId`, not a position. */
    itemId: string;
    children?: Snippet;
  };

  let { itemId, class: className, children, ...props }: Props = $props();

  const { root } = useOmbraRoot();
  const track = useOmbraTrack();
  const active = $derived(track.active(itemId));

  setOmbraSlide(() => itemId);

  const register = (element: HTMLElement) => {
    const id = itemId;

    return untrack(() => root.registerSlide({ itemId: id, element }));
  };
</script>

<!-- Peeking neighbours stay on screen. Only the active slide is exposed. -->
<div
  role="group"
  aria-roledescription="slide"
  {...props}
  data-slot="ombra-slide"
  data-active={active ? "true" : "false"}
  aria-hidden={active ? undefined : "true"}
  class={cn(
    "flex h-full min-h-0 w-[86cqi] shrink-0 snap-center snap-always items-center justify-center [container-type:size] data-[active=true]:z-1 transition-opacity duration-200 ease-out motion-reduce:transition-none in-data-[neighbours=hidden]:data-[active=false]:opacity-0",
    className,
  )}
  {@attach register}
>
  {#if track.mounted(itemId)}
    {@render children?.()}
  {/if}
</div>
