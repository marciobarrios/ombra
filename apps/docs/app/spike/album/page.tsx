import { OmbraAlbum } from "../../../../../registry/ombra/ombra-album";

import { album } from "../recipes/recipe-items";

/**
 * Test bench for the album recipe: a standalone trigger, a custom header holding every
 * control, `<picture>` media, and no thumbnail strip or zoom, from the gallery's parts.
 */
export default function AlbumPage() {
  return (
    <main className="mx-auto grid w-full max-w-xl gap-6 px-4 py-12">
      <h1 className="text-2xl text-foreground">Album recipe</h1>
      <OmbraAlbum title="Coast and city" photos={album} />
    </main>
  );
}
