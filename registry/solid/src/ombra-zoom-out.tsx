/** @jsxImportSource @solidjs/web */
import { useContext } from "solid-js";

import { OmbraAction } from "./ombra-action";
import type { OmbraControlProps } from "./ombra-action";
import { ViewerContext } from "./ombra-context";

/**
 * Zooms the active photo out one step. Disabled while it rests at its fitted size. Give it visible
 * text or an `aria-label` in the reader's language.
 */
export function OmbraZoomOut(props: OmbraControlProps) {
  const context = useContext(ViewerContext);

  return (
    <OmbraAction
      {...props}
      slot="ombra-zoom-out"
      off={!context.zoomable || !context.zoomed}
      onPress={context.viewer.zoom.zoomOut}
    />
  );
}
