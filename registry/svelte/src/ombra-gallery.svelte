<!--
@component
The default gallery: an optional recipe built only from Ombra's public parts. Copy it and edit the
markup to move, replace or leave out any part. Children replace the triggers' layout.
-->
<script lang="ts">
  import type { OmbraGalleryItem } from "@useombra/core/types";
  import { cn } from "cn";
  import type { ComponentProps, Snippet } from "svelte";
  import type { ClassValue } from "svelte/elements";

  import { setOmbraGalleryItems } from "./ombra-context";
  import OmbraGalleryGrid from "./ombra-gallery-grid.svelte";
  import OmbraGalleryViewer from "./ombra-gallery-viewer.svelte";
  import OmbraRoot from "./ombra-root.svelte";

  type Props = Omit<
    ComponentProps<typeof OmbraRoot>,
    "children" | "itemIds" | "payload" | "defaultPayload" | "onPayloadChange"
  > & {
    /** Each item's `id` is its stable identity: a reorder keeps the open photo open. */
    items: readonly OmbraGalleryItem[];
    /** Shows the thumbnail strip under the photo. A single photo never has one. */
    thumbnails?: boolean;
    class?: ClassValue;
    /**
     * The triggers' layout. Defaults to `OmbraGalleryGrid`; pass `OmbraBento`, `OmbraMosaic` or
     * your own triggers. Layouts read the items with `useOmbraGalleryItems()`.
     */
    children?: Snippet;
  };

  let { items, thumbnails = true, class: className, children, ...root }: Props = $props();

  setOmbraGalleryItems(() => items);
</script>

<OmbraRoot {...root} itemIds={items.map((item) => item.id)}>
  <div data-slot="ombra-root" class={cn("text-foreground", className)}>
    {#if children}{@render children()}{:else}<OmbraGalleryGrid />{/if}
    <OmbraGalleryViewer {items} {thumbnails} />
  </div>
</OmbraRoot>
