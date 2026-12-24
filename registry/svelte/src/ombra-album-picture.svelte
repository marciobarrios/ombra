<!--
@component
An album photo with its alternative sources. `<picture>` lays out as its image.
-->
<script module lang="ts">
  /** The album recipe's own photo shape. The root needs only the IDs. */
  export type OmbraAlbumPhoto = {
    id: string;
    alt: string;
    caption?: string;
    width: number;
    height: number;
    /** The fallback source. */
    src: string;
    /** Sources the browser may prefer, such as a modern format, offered through `<source>`. */
    sources?: readonly { srcSet: string; type: string }[];
  };
</script>

<script lang="ts">
  import type { ClassValue } from "svelte/elements";

  type Props = { photo: OmbraAlbumPhoto; sizes: string; class?: ClassValue };

  let { photo, sizes, class: className }: Props = $props();
</script>

<picture class="contents">
  {#each photo.sources as source (source.type)}
    <source type={source.type} {sizes} srcset={source.srcSet} />
  {/each}
  <img
    src={photo.src}
    alt=""
    width={photo.width}
    height={photo.height}
    draggable="false"
    class={className}
  />
</picture>
