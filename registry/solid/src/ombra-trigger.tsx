/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { DialogTrigger } from "@ui-sdk/solid/dialog";
import { omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, createElementSignal } from "./ombra-context";

export type OmbraTriggerProps = Omit<
  JSX.IntrinsicElements["button"],
  "children" | "disabled" | "ref" | "style"
> & {
  /** The item this trigger opens: its stable ID, not its position. */
  itemId: string;
  /** The thumbnail to fly from, for markup such as a poster that shares a box with its badge. */
  mediaRef?: HTMLElement | null | undefined;
  /**
   * The key the press carries to the viewer, such as the ID of the message the photo belongs to.
   * The root builds its collection from it. Without one, the current collection stays.
   */
  payload?: string | undefined;
  disabled?: boolean;
  children?: JSX.Element;
};

/** The button that opens its item. The morph flies from the first image inside it, or from `mediaRef`. */
export function OmbraTrigger(props: OmbraTriggerProps) {
  const { root, effect } = useContext(RootContext);
  const [element, setElement] = createElementSignal<HTMLButtonElement>();

  effect(
    DEPTH.portal,
    () => [props.itemId, element()],
    ([itemId, node]) =>
      node
        ? root.registerTrigger({
            itemId,
            element: node,
            media: () => props.mediaRef ?? null,
            payload: () => props.payload,
          })
        : undefined,
  );

  return (
    <DialogTrigger
      {...omit(props, "itemId", "mediaRef", "payload")}
      ref={setElement}
      render={(part) => <button {...part} data-slot="ombra-trigger" />}
    />
  );
}
