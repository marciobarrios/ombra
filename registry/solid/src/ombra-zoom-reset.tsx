/** @jsxImportSource @solidjs/web */
import { useContext } from "solid-js";

import { OmbraAction } from "./ombra-action";
import type { OmbraControlProps } from "./ombra-action";
import { ViewerContext } from "./ombra-context";

/**
 * Returns the active photo to its fitted size. Disabled while it rests there. Give it visible text or an
 * `aria-label` in the reader's language.
 */
export function OmbraZoomReset(props: OmbraControlProps) {
  const context = useContext(ViewerContext);

  return (
    <OmbraAction
      {...props}
      slot="ombra-zoom-reset"
      off={!context.zoomable || !context.zoomed}
      onPress={context.viewer.zoom.home}
    />
  );
}
