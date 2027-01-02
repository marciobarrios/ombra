import { cn } from "cn";

import { create, setAttributes } from "./attributes";
import { ENGLISH, nameControls } from "./labels";
import type { OmbraLabels } from "./labels";
import { OmbraRootElement, takeEarly } from "./ombra-root";
import type { OmbraSlidesElement } from "./ombra-slides";
import {
  CLOSE_ICON,
  NEXT_ICON,
  PREVIOUS_ICON,
  contentFrom,
  control,
  elementFrom,
  withFallback,
} from "./recipe-html";

/** The album recipe's own photo shape. The root needs only the IDs. */
export type OmbraAlbumPhoto = {
  id: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
  /** The fallback source. */
  src: string;
  /** Sources the browser may prefer, such as a modern format, offered through `<source>`. */
  sources?: readonly { srcSet: string; type: string }[];
};

const ALBUM_ENGLISH: OmbraLabels = { ...ENGLISH, close: "Close album" };

const COVER =
  "relative block w-full overflow-hidden rounded-[6px] text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const COVER_SIZES = "(min-width: 768px) 40vw, 100vw";

// The cover is named by this text, so speech input can say what it shows.
const COVER_LABEL = `
<span class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-linear-to-t from-black/60 to-transparent p-3 pt-10 text-white">
  <span class="text-base font-medium"></span>
  <span class="font-mono text-xs"></span>
</span>`;

const VIEWER = `
<ombra-portal>
  <template>
    <ombra-backdrop></ombra-backdrop>
    <ombra-content data-slot="ombra-album">
      <ombra-chrome>
        <header data-slot="ombra-album-header" class="flex touch-none items-center gap-1 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pl-[max(0.75rem,env(safe-area-inset-left))]">
          <div class="flex min-w-0 flex-1 flex-col">
            <ombra-title class="truncate text-base font-medium"></ombra-title>
            <ombra-counter class="font-mono text-xs whitespace-nowrap text-(--ombra-ink)/70 tabular-nums"></ombra-counter>
          </div>
          ${control("ombra-previous", PREVIOUS_ICON)}
          ${control("ombra-next", NEXT_ICON)}
          ${control("ombra-close", CLOSE_ICON)}
        </header>
      </ombra-chrome>
      <div class="relative min-h-0 min-w-0 flex-1">
        <!-- Album photos have no thumbnail to show while a slide mounts, so every one stays. -->
        <ombra-slides mount-reach="Infinity"><template></template></ombra-slides>
      </div>
    </ombra-content>
  </template>
</ombra-portal>`;

const SLIDE = `
<ombra-slide class="flex-col">
  <div class="flex min-h-0 w-full flex-1 px-3 [container-type:size]">
    <ombra-media class="group/media rounded-[6px] data-[status=error]:bg-(--ombra-ink)/5"></ombra-media>
  </div>
  <ombra-chrome class="w-full pt-3 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
    <ombra-caption described="false"></ombra-caption>
  </ombra-chrome>
</ombra-slide>`;

/** A photo with its alternative sources. `<picture>` lays out as its image, which takes the class. */
function pictureFor(photo: OmbraAlbumPhoto, sizes: string, classes: string): HTMLElement {
  const picture = create("picture", { class: "contents" });

  picture.append(create("img", { alt: "", draggable: "false", class: classes }));
  writePicture(picture, photo, sizes);

  return picture;
}

/** Shows a photo on a picture. The image stays the same element, which a morph can hold. */
function writePicture(
  picture: Element,
  { sources, width, height, src }: OmbraAlbumPhoto,
  sizes: string,
) {
  const image = picture.querySelector("img");

  for (const source of picture.querySelectorAll("source")) source.remove();

  image?.before(
    ...(sources ?? []).map(({ srcSet, type }) => create("source", { type, sizes, srcset: srcSet })),
  );

  if (image) setAttributes(image, { width, height, src });
}

function slideFor(photo: OmbraAlbumPhoto, labels: OmbraLabels): HTMLElement {
  const slide = withFallback(elementFrom(SLIDE), labels.failed);
  const media = slide.querySelector("ombra-media");
  const caption = slide.querySelector("ombra-caption");

  setAttributes(slide, {
    "item-id": photo.id,
    "aria-label": photo.alt,
    "aria-roledescription": labels.slide,
  });

  if (media) {
    setAttributes(media, { width: photo.width, height: photo.height });
    // The image fills the media itself.
    media.prepend(
      pictureFor(
        photo,
        "100vw",
        "h-full w-full rounded-[6px] object-contain group-data-[status=error]/media:opacity-0",
      ),
    );
  }

  if (caption) caption.textContent = photo.caption ?? "";

  return slide;
}

/** The album's elements the recipe writes to. */
type Album = {
  trigger: HTMLElement;
  button: HTMLButtonElement;
  label: HTMLElement;
  title: HTMLElement | null;
  track: OmbraSlidesElement | null;
  slides: DocumentFragment | undefined;
};

/**
 * A second recipe from the same public parts as `<ombra-gallery>`: one cover opens the whole album,
 * the header holds the title and every control, photos render through `<picture>`, and there is no
 * thumbnail strip and no zoom. Set `photos`; the first is the cover.
 *
 * Attributes, besides those of `<ombra-root>`, whose `itemIds` it sets:
 *
 * - `name`: the album's name, which is the cover's label and the viewer's visible title. Not
 *   `title`, which browsers show as a tooltip.
 * - `cover-class`: classes for the cover's button, such as its height.
 *
 * `labels` replaces the English text the album writes, such as the names of its buttons.
 */
export class OmbraAlbumElement extends OmbraRootElement {
  static override readonly observedAttributes = [
    ...OmbraRootElement.observedAttributes,
    "name",
    "cover-class",
  ];

  #photos: readonly OmbraAlbumPhoto[] = [];
  #labels = ALBUM_ENGLISH;
  #album: Album | null = null;
  // The viewer's slides and the cover, with the photo each was made from. A page that sets the same
  // photos again keeps them, and so the image a morph lands on.
  readonly #slides = new Map<string, { key: string; slide: HTMLElement }>();
  #coverKey: string | null = null;

  /** The photos, in order. Set a new array to change them. */
  get photos(): readonly OmbraAlbumPhoto[] {
    return this.#photos;
  }

  set photos(photos: readonly OmbraAlbumPhoto[]) {
    this.#photos = photos;
    this.itemIds = photos.map(({ id }) => id);
    this.#fill();
  }

  /**
   * The album's own text, in English unless the page sets it. Set the ones to change before
   * `photos`: the album writes them as it makes its elements.
   */
  get labels(): OmbraLabels {
    return this.#labels;
  }

  set labels(labels: Partial<OmbraLabels>) {
    this.#labels = { ...ALBUM_ENGLISH, ...labels };
  }

  override connectedCallback() {
    super.connectedCallback();
    takeEarly(this, ["labels", "photos"]);
    this.addEventListener("ombra-render", this.#paint);
    this.#fill();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("ombra-render", this.#paint);
  }

  /** Shows the first photo on the cover, and gives the viewer a slide for each. */
  #fill() {
    const [cover] = this.#photos;

    if (!this.isConnected || (!this.#album && !cover)) return;

    const { trigger, button, label, slides } = (this.#album ??= this.#build());

    for (const [itemId, { slide }] of this.#slides) {
      if (this.#photos.some(({ id }) => id === itemId)) continue;

      slide.remove();
      this.#slides.delete(itemId);
    }

    for (const photo of this.#photos) {
      const key = JSON.stringify(photo);
      const known = this.#slides.get(photo.id);

      if (known?.key === key) continue;

      const slide = slideFor(photo, this.#labels);

      known?.slide.remove();
      slides?.append(slide);
      this.#slides.set(photo.id, { key, slide });
    }

    if (!cover) {
      trigger.remove();

      return;
    }

    const coverKey = JSON.stringify(cover);
    const picture = button.querySelector("picture");

    setAttributes(trigger, { "item-id": cover.id });

    // Without a height from `cover-class`, the image's width and height give the cover its ratio,
    // before it loads too.
    if (!picture) {
      button.append(pictureFor(cover, COVER_SIZES, "h-full w-full object-cover"), label);
    } else if (this.#coverKey !== coverKey) writePicture(picture, cover, COVER_SIZES);

    this.#coverKey = coverKey;
    this.#paint();

    if (trigger.parentNode !== this) this.prepend(trigger);
  }

  #build(): Album {
    const content = contentFrom(VIEWER);
    const parts = content.querySelector("template")?.content;
    const counter = parts?.querySelector("ombra-counter");
    const track = parts?.querySelector("ombra-slides") ?? null;
    const trigger = create("ombra-trigger", {});
    const button = create("button", { type: "button" });

    if (parts) nameControls(parts, this.#labels);

    if (counter) counter.format = ({ position, count }) => this.#labels.position(position, count);

    if (track) {
      setAttributes(track, { "aria-roledescription": this.#labels.carousel });
      track.announce = (_itemId, position, count) =>
        this.#labels.announcement(position, count, false);
    }

    trigger.append(button);

    const album = {
      trigger,
      button,
      label: elementFrom(COVER_LABEL),
      title: parts?.querySelector("ombra-title") ?? null,
      track,
      slides: track?.querySelector("template")?.content,
    };

    this.append(content);

    return album;
  }

  readonly #paint = () => {
    if (!this.#album) return;

    const { button, label, title, track } = this.#album;
    const name = this.getAttribute("name") ?? "";
    const [coverName, coverCount] = label.children;

    setAttributes(button, { class: cn(COVER, this.getAttribute("cover-class")) });

    if (coverName) coverName.textContent = name;

    if (coverCount) coverCount.textContent = this.#labels.photos(this.#photos.length);

    if (title) title.textContent = name;

    if (track) setAttributes(track, { "aria-label": name });

    // Only the active photo's caption describes the dialog, once the one before it has stopped.
    let active: Element | null = null;

    for (const slide of track?.querySelectorAll("ombra-slide") ?? []) {
      const itemId = slide.getAttribute("item-id");
      const caption = slide.querySelector("ombra-caption");
      const photo = this.#photos.find(({ id }) => id === itemId);

      if (photo) setAttributes(slide, { "aria-label": photo.alt });

      if (itemId === this.activeId && caption?.textContent) active = caption;
      else if (caption) setAttributes(caption, { described: "false" });
    }

    if (active) setAttributes(active, { described: null });
  };
}
