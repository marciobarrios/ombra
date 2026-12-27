/** @jsxImportSource @solidjs/web */
import { OmbraGallery } from "@ombra/solid/ombra-gallery";
import { getRequestEvent } from "@solidjs/web";

import { photos } from "../../docs/app/spike/photos";
import { SolidRecipesBench } from "../../docs/app/spike/solid/solid-recipes-bench";

import "./app.css";

/** The server reads the path from the request, and the browser from its address. */
const path = () => new URL(getRequestEvent()?.request.url ?? window.location.href).pathname;

/**
 * Every Solid recipe, rendered on a server by Solid 2's start mode and hydrated (MAR-358). `/open`
 * holds a gallery that starts open: the server renders its triggers, and the viewer opens once it
 * hydrates.
 */
export default function App() {
  return path() === "/open" ? (
    <OmbraGallery items={photos} defaultOpen defaultActiveId="forest" />
  ) : (
    <SolidRecipesBench />
  );
}
