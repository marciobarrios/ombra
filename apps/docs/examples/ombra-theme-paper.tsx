import { OmbraGallery } from "@/components/ombra/ombra-gallery";
import type { OmbraGalleryItem } from "@/components/ombra/ombra-gallery";

// The paper theme is CSS in your global stylesheet, so nothing changes here: every Ombra viewer
// in the app takes the look, and the core files stay as they are.
export function Photos({ photos }: { photos: readonly OmbraGalleryItem[] }) {
  return <OmbraGallery items={photos} />;
}
