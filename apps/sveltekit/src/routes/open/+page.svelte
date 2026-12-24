<!--
@component
A gallery that starts open. The server renders its triggers, and the viewer opens once it hydrates.
-->
<script lang="ts">
  import OmbraGallery from "@ombra/svelte/ombra-gallery.svelte";

  import { photos } from "../../../../docs/app/spike/photos";
</script>

<OmbraGallery items={photos} defaultOpen defaultActiveId="forest" />
