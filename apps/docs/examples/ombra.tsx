import {
  OmbraBackdrop,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";

const harbor =
  "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80";

const photos = [{ id: "harbor", alt: "A harbor at dusk", width: 1600, height: 1067, src: harbor }];

export function Lightbox() {
  return (
    <OmbraRoot itemIds={photos.map((photo) => photo.id)}>
      {photos.map((photo) => (
        <OmbraTrigger key={photo.id} itemId={photo.id} className="block size-40 overflow-hidden">
          <img
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            className="size-full object-cover"
          />
        </OmbraTrigger>
      ))}

      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent aria-label="Photos">
          <OmbraClose aria-label="Close">×</OmbraClose>
          <OmbraSlides>
            {photos.map((photo) => (
              <OmbraSlide key={photo.id} itemId={photo.id} aria-label={photo.alt}>
                <OmbraMedia width={photo.width} height={photo.height}>
                  <img src={photo.src} alt="" width={photo.width} height={photo.height} />
                </OmbraMedia>
              </OmbraSlide>
            ))}
          </OmbraSlides>
        </OmbraContent>
      </OmbraPortal>
    </OmbraRoot>
  );
}
