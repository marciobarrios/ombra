import { OmbraGallery } from "@/components/ombra/ombra-gallery";

import { photos } from "./photos";

const items = photos.map((photo) => ({ ...photo, frame: "3 / 2" }));

export function Gallery() {
  return <OmbraGallery items={items} />;
}
