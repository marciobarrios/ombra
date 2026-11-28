import { OmbraGallery } from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";
import { OmbraMasonry } from "@/components/ombra/ombra-masonry";

// Each photo keeps its own shape: its width over height, or its frame without them.
export function PhotoColumns({ photos }: { photos: readonly OmbraGalleryItem[] }) {
  return (
    <OmbraGallery items={photos}>
      <OmbraMasonry className="[--ombra-gap:0.75rem]" />
    </OmbraGallery>
  );
}
