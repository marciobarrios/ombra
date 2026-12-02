import { notFound } from "next/navigation";

import { PhotoPage } from "@/components/ombra/examples/modal-routes";
import { photos } from "@/components/ombra/examples/photos";

export function generateStaticParams() {
  return photos.map((photo) => ({ id: photo.id }));
}

export default async function Photo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photo = photos.find((entry) => entry.id === id);

  if (!photo) notFound();

  return <PhotoPage photo={photo} />;
}
