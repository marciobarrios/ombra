/** @jsxImportSource @solidjs/web */
import { activeIndex } from "@useombra/core/gallery-state";
import { useContext } from "solid-js";

import { OmbraAction } from "./ombra-action";
import type { OmbraControlProps } from "./ombra-action";
import { RootContext } from "./ombra-context";

/**
 * Goes to the next item. Disabled on the last. Give it visible text or an
 * `aria-label` in the reader's language.
 */
export function OmbraNext(props: OmbraControlProps) {
  const context = useContext(RootContext);
  const index = () => activeIndex(context.gallery);

  return (
    <OmbraAction
      {...props}
      slot="ombra-next"
      off={index() < 0 || index() >= context.gallery.itemIds.length - 1}
      onPress={() => {
        context.step(1);
      }}
    />
  );
}
