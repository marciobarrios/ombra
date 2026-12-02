import { photos } from "@/components/ombra/examples/photos";

export function generateStaticParams() {
  return photos.map((photo) => ({ id: photo.id }));
}

// A press on the grid lands here instead of the full page. The route only puts the photo in
// the URL: the viewer lives in the layout, so it can morph back after this route has gone.
export default function InterceptedPhoto() {
  return null;
}
