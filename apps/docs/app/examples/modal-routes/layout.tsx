import { Suspense } from "react";
import type { ReactNode } from "react";

import { PhotoRoutes } from "@/components/ombra/examples/modal-routes";

export default function GalleryLayout({
  children,
  modal,
}: {
  children: ReactNode;
  modal: ReactNode;
}) {
  return (
    // With Cache Components, Next.js prerenders the intercepted route before it knows the
    // photo. PhotoRoutes reads the URL, so it waits inside a boundary there.
    <Suspense>
      <PhotoRoutes>
        {children}
        {modal}
      </PhotoRoutes>
    </Suspense>
  );
}
