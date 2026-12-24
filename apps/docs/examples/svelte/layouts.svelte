<script lang="ts">
  import OmbraAlbum from "$lib/components/ombra/ombra-album.svelte";
  import OmbraBento from "$lib/components/ombra/ombra-bento.svelte";
  import OmbraGallery from "$lib/components/ombra/ombra-gallery.svelte";
  import OmbraMosaic from "$lib/components/ombra/ombra-mosaic.svelte";

  import { photos } from "./photos";
</script>

<OmbraGallery items={photos}><OmbraBento class="max-w-2xl" /></OmbraGallery>

<OmbraGallery items={photos}><OmbraMosaic class="[--ombra-row-height:10rem]" /></OmbraGallery>

<OmbraAlbum title="Summer trip" {photos} />
