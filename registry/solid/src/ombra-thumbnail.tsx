/** @jsxImportSource @solidjs/web */
import { Show, createMemo, createSignal, omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { OmbraAction } from "./ombra-action";
import type { OmbraControlProps } from "./ombra-action";
import { RootContext, StripContext } from "./ombra-context";

export type OmbraThumbnailProps = Omit<OmbraControlProps, "ref"> & {
  /** The item this thumbnail goes to: the trigger's `itemId`. */
  itemId: string;
};

/**
 * Goes to its item, and carries `data-active` and `aria-current` while that item is active. In a
 * strip, only the thumbnails near view mount their content, unless it may be their name: give each
 * an `aria-label` in the reader's language.
 */
export function OmbraThumbnail(props: OmbraThumbnailProps) {
  const context = useContext(RootContext);
  const watch = useContext(StripContext);
  const [near, setNear] = createSignal(false);
  let element!: HTMLButtonElement;

  const active = createMemo(() => context.gallery.activeId === props.itemId);

  const mounted = createMemo(
    () =>
      !watch ||
      near() ||
      active() ||
      !(props["aria-label"] || "").trim() ||
      (props["aria-labelledby"] ?? null) !== null,
  );

  context.effect(
    DEPTH.thumbnail,
    () => [],
    () => watch?.(element, setNear),
  );

  return (
    <OmbraAction
      aria-current={active() ? "true" : undefined}
      {...omit(props, "itemId", "children")}
      ref={(node) => {
        element = node;
      }}
      slot="ombra-thumbnail"
      data-active={active() ? "true" : "false"}
      classes="size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100"
      onPress={() => {
        context.goTo(props.itemId);
      }}
    >
      <Show when={mounted()}>{props.children}</Show>
    </OmbraAction>
  );
}
