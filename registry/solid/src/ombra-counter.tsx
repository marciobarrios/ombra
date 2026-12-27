/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { activeIndex } from "@useombra/core/gallery-state";
import { createMemo, omit, useContext } from "solid-js";

import { RootContext } from "./ombra-context";

export type OmbraCounterState = {
  activeId: string | null;
  /** Zero-based position of the active item, or -1 when there is none. */
  index: number;
  /** One-based position of the active item, or 0 when there is none. */
  position: number;
  count: number;
};

export type OmbraCounterProps = Omit<JSX.IntrinsicElements["span"], "children" | "style"> & {
  /** Formats the text from the position and count. It runs again as they change. */
  children?: (counter: OmbraCounterState) => JSX.Element;
};

/** The active item's position. Without children it shows `1 / 12`. */
export function OmbraCounter(props: OmbraCounterProps) {
  const context = useContext(RootContext);

  const counter = createMemo((): OmbraCounterState => {
    const index = activeIndex(context.gallery);
    const { activeId, itemIds } = context.gallery;

    return { activeId, index, position: index + 1, count: itemIds.length };
  });

  return (
    <span
      {...omit(props, "children")}
      data-slot="ombra-counter"
      data-position={counter().position}
      data-count={counter().count}
    >
      {props.children?.(counter()) ?? `${counter().position} / ${counter().count}`}
    </span>
  );
}
