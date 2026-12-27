import { OmbraGallery, OmbraGalleryTile } from "../../../registry/ombra/ombra-gallery";
import { photos } from "./spike/photos";

/** Where each photo goes, in reading order. Seven photos fill the wall at either width. */
const places = [
  "col-span-2 lg:col-[5/span_5] lg:row-[1/span_2]",
  "row-span-2 lg:col-[1/span_2] lg:row-[1/span_2]",
  "lg:col-[3/span_2] lg:row-1",
  "lg:col-[3/span_2] lg:row-2",
  "row-span-2 lg:col-[10/span_3] lg:row-[1/span_3]",
  "lg:col-[1/span_4] lg:row-3",
  "lg:col-[5/span_5] lg:row-3",
] as const;

/** Seven photos, edge to edge, that open in the gallery recipe. The largest comes first. */
export function PhotoWall({ ids }: { ids: readonly string[] }) {
  const items = ids.map((id) => {
    const photo = photos.find((entry) => entry.id === id);

    if (!photo) throw new Error(`The photo wall names ${id}, which is not a photo.`);

    return photo;
  });

  return (
    <OmbraGallery items={items}>
      <div className="grid auto-rows-[clamp(8rem,38vw,14rem)] grid-cols-2 gap-2 lg:auto-rows-[clamp(9rem,13vw,13rem)] lg:grid-cols-12">
        {items.map((item, index) => (
          <OmbraGalleryTile
            key={item.id}
            item={item}
            sizes={
              index === 0 ? "(min-width: 1024px) 42vw, 100vw" : "(min-width: 1024px) 34vw, 50vw"
            }
            className={places[index]}
          />
        ))}
      </div>
    </OmbraGallery>
  );
}
