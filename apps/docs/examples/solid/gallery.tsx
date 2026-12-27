import { OmbraGallery } from "@/components/ombra/ombra-gallery";

import { photos } from "./photos";

export function Gallery() {
  return <OmbraGallery items={photos} />;
}
