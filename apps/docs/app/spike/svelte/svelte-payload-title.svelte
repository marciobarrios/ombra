<script lang="ts">
  import { useOmbraRoot } from "@ombra/svelte/ombra-context";
  import OmbraTitle from "@ombra/svelte/ombra-title.svelte";

  import { photos } from "../photos";

  const context = useOmbraRoot();
  const photo = $derived(photos.find(({ id }) => id === context.gallery.activeId));
</script>

<OmbraTitle class="sr-only">{photo?.alt}</OmbraTitle>
