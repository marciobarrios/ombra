import { OmbraAlbum } from "@/components/ombra/ombra-album";
import type { OmbraAlbumPhoto } from "@/components/ombra/ombra-album";

const harbor =
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80";

const photos: readonly OmbraAlbumPhoto[] = [
  {
    id: "harbor",
    alt: "A harbor at dusk",
    caption: "Harbor",
    width: 1600,
    height: 1067,
    src: harbor,
  },
];

export function Album() {
  return <OmbraAlbum title="Summer trip" photos={photos} />;
}
