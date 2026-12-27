/** @jsxImportSource @solidjs/web */
import { useContext } from "solid-js";

import { OmbraAction } from "./ombra-action";
import type { OmbraControlProps } from "./ombra-action";
import { ViewerContext } from "./ombra-context";

/**
 * Zooms the active photo in one step. Disabled while the active slide has no `OmbraZoom`. Give it visible text or an
 * `aria-label` in the reader's language.
 */
export function OmbraZoomIn(props: OmbraControlProps) {
  const context = useContext(ViewerContext);

  return (
    <OmbraAction
      {...props}
      slot="ombra-zoom-in"
      off={!context.zoomable}
      onPress={context.viewer.zoom.zoomIn}
    />
  );
}
