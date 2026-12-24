<!--
@component
Makes its slide's media zoomable: pinch, double-tap, ctrl+wheel, trackpad pinch and the `+`, `-` and
`0` keys. The arrow keys pan while zoomed. A slide without it does not zoom. Wrap the `OmbraMedia`:
zooming scales this surface, never the media's resting box, so a morph still lands where it rests.
-->
<script lang="ts">
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { useOmbraRoot, useOmbraSlide } from "./ombra-context";

  type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    /**
     * The largest scale, relative to the fitted media. Without it, zoom stops where the media
     * shows at its natural size, and media that already fits at that size does not zoom.
     */
    maxScale?: number;
    children?: Snippet;
  };

  let { maxScale, class: className, children, ...props }: Props = $props();

  const { root } = useOmbraRoot();
  const slide = useOmbraSlide();

  const register = (element: HTMLElement) => {
    const zoom = { itemId: slide(), element, maxScale };

    return untrack(() => root.registerZoom(zoom));
  };
</script>

<!-- `touch-manipulation` keeps Safari's native double-tap zoom off the photo. The track still owns
horizontal scrolling. -->
<div
  {...props}
  data-slot="ombra-zoom"
  class={cn(
    "flex h-full min-h-0 w-full min-w-0 touch-manipulation items-center justify-center",
    className,
  )}
  {@attach register}
>
  {@render children?.()}
</div>
