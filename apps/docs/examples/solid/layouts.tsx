import { OmbraAlbum } from "@/components/ombra/ombra-album";
import { OmbraBento } from "@/components/ombra/ombra-bento";
import { OmbraGallery } from "@/components/ombra/ombra-gallery";
import { OmbraMosaic } from "@/components/ombra/ombra-mosaic";

import { photos } from "./photos";

export function Layouts() {
  return (
    <>
      <OmbraGallery items={photos}>
        <OmbraBento class="max-w-2xl" />
      </OmbraGallery>

      <OmbraGallery items={photos}>
        <OmbraMosaic class="[--ombra-row-height:10rem]" />
      </OmbraGallery>

      <OmbraAlbum title="Summer trip" photos={photos} />
    </>
  );
}
