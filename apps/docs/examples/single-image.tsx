import { X } from "lucide-react";

import { OmbraCaption } from "@/components/ombra/ombra-caption";
import {
  OmbraBackdrop,
  OmbraChrome,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
} from "@/components/ombra/ombra-dialog";
import { OmbraRoot } from "@/components/ombra/ombra-root";
import { OmbraMedia, OmbraSlide, OmbraSlides } from "@/components/ombra/ombra-slides";
import { OmbraTrigger } from "@/components/ombra/ombra-trigger";
import { OmbraZoom } from "@/components/ombra/ombra-zoom";

const hero = {
  id: "cliffs",
  alt: "Green cliffs and a winding road under a breaking sky",
  caption: "Cloud on the cliff, road in the grass.",
  src: "/photos/04-1600.webp",
  thumbSrc: "/photos/04-960.webp",
  srcSet: "/photos/04-960.webp 960w, /photos/04-1600.webp 1600w",
  width: 1600,
  height: 953,
};

export function SingleImage() {
  return (
    // One item: the viewer has nowhere to go, so it needs no previous, next or strip.
    <OmbraRoot itemIds={[hero.id]}>
      <article className="max-w-xl">
        <figure>
          <OmbraTrigger
            itemId={hero.id}
            className="block aspect-[2/1] w-full overflow-hidden rounded-md"
          >
            <img
              src={hero.thumbSrc}
              srcSet={hero.srcSet}
              sizes="(min-width: 640px) 36rem, 100vw"
              alt={hero.alt}
              width={hero.width}
              height={hero.height}
              className="size-full object-cover"
            />
          </OmbraTrigger>
          <figcaption className="mt-2 text-sm text-muted-foreground">{hero.caption}</figcaption>
        </figure>
        <p className="mt-4 text-sm leading-6">
          The road leaves the coast at the last village and climbs into the grass. Press the photo
          to see all of it, then pinch or double-tap to look closer.
        </p>
      </article>

      <OmbraPortal>
        <OmbraBackdrop />
        <OmbraContent aria-label={hero.alt} className="p-0">
          <div data-slot="ombra-sheet" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <OmbraChrome>
              <header className="flex justify-end pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-3">
                <OmbraClose aria-label="Close">
                  <X aria-hidden="true" className="size-5" />
                </OmbraClose>
              </header>
            </OmbraChrome>
            <div className="min-h-0 flex-1">
              <OmbraSlides aria-label="Photo">
                <OmbraSlide itemId={hero.id}>
                  <OmbraZoom>
                    <OmbraMedia width={hero.width} height={hero.height}>
                      <img
                        src={hero.src}
                        srcSet={hero.srcSet}
                        sizes="100vw"
                        alt=""
                        width={hero.width}
                        height={hero.height}
                        draggable={false}
                        className="rounded-[6px]"
                      />
                    </OmbraMedia>
                  </OmbraZoom>
                </OmbraSlide>
              </OmbraSlides>
            </div>
            <OmbraChrome>
              <footer className="pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
                <OmbraCaption>{hero.caption}</OmbraCaption>
              </footer>
            </OmbraChrome>
          </div>
        </OmbraContent>
      </OmbraPortal>
    </OmbraRoot>
  );
}
