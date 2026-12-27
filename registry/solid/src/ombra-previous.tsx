/** @jsxImportSource @solidjs/web */
import { activeIndex } from "@useombra/core/gallery-state";
import { useContext } from "solid-js";

import { OmbraAction } from "./ombra-action";
import type { OmbraControlProps } from "./ombra-action";
import { RootContext } from "./ombra-context";

/**
 * Goes to the previous item. Disabled on the first. Give it visible text or an
 * `aria-label` in the reader's language.
 */
export function OmbraPrevious(props: OmbraControlProps) {
  const context = useContext(RootContext);

  return (
    <OmbraAction
      {...props}
      slot="ombra-previous"
      off={activeIndex(context.gallery) <= 0}
      onPress={() => {
        context.step(-1);
      }}
    />
  );
}
