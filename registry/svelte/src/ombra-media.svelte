<!--
@component
The full-size media a morph lands on. It takes the largest box of its ratio that fits the slide.
Without `width` and `height`, it uses the thumbnail's size, then the image's own once it loads.
-->
<script lang="ts">
  import { imageIn } from "@useombra/core/geometry";
  import { initialMediaState, mediaReducer, mediaSize, watchImage } from "@useombra/core/media-status";
  import type { MediaAction } from "@useombra/core/media-status";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { useOmbraRoot, useOmbraSlide } from "./ombra-context";

  type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    /** Intrinsic width. With `height`, it reserves the box before the image loads. */
    width?: number | undefined;
    /** Intrinsic height. */
    height?: number | undefined;
    children?: Snippet;
  };

  let { width, height, class: className, children, ...props }: Props = $props();

  const { root } = useOmbraRoot();
  const slide = useOmbraSlide();

  let media = $state.raw(initialMediaState);

  const measuring = $derived(width === undefined || height === undefined);
  const size = $derived(mediaSize(width, height, media));
  const sizeWidth = $derived(size?.width);
  const sizeHeight = $derived(size?.height);

  const send = (action: MediaAction) => {
    media = mediaReducer(untrack(() => media), action);
  };

  // Through CSSOM, which a strict style CSP allows, not a `style` attribute (MAR-593).
  const fit = (element: HTMLElement) => {
    const ratio = sizeWidth && sizeHeight ? sizeWidth / sizeHeight : 1;

    element.style.setProperty("--ombra-media-ratio", `${ratio}`);
  };

  const register = (element: HTMLElement) => {
    const itemId = slide();

    // A morph needs the size, so media still measuring itself is not a landing yet.
    if (sizeWidth === undefined || sizeHeight === undefined) return;

    const source = { itemId, element, width: sizeWidth, height: sizeHeight };

    return untrack(() => root.registerMedia(source));
  };

  const listen = (element: HTMLElement) => untrack(() => watchImage(element, send));

  $effect(() => {
    if (!measuring) return;

    const itemId = slide();
    const thumbnail = untrack(() => imageIn(root.triggerFor(itemId)?.media ?? null));

    if (thumbnail?.complete && thumbnail.naturalWidth > 0) {
      send({
        type: "thumbnail-measured",
        width: thumbnail.naturalWidth,
        height: thumbnail.naturalHeight,
      });
    }
  });
</script>

<div
  {...props}
  data-slot="ombra-media"
  data-status={media.status}
  class={cn(
    "relative m-auto aspect-(--ombra-media-ratio) w-[min(100cqw,calc(100cqh*var(--ombra-media-ratio)))] max-h-full max-w-full shrink-0 [&>img]:h-full [&>img]:w-full [&>img]:object-contain",
    size === null && media.status !== "error" && "opacity-0",
    measuring && "transition-opacity duration-200 ease-out motion-reduce:transition-none",
    className,
  )}
  {@attach fit}
  {@attach register}
  {@attach listen}
>
  {@render children?.()}
</div>
