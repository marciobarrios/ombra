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
  disabled?: boolean;
  children?: JSX.Element;
};

/** The button that opens its item. The morph flies from the first image inside it. */
export function OmbraTrigger(props: OmbraTriggerProps) {
  const { root, effect } = useContext(RootContext);
  const [element, setElement] = createElementSignal<HTMLButtonElement>();

  effect(
    DEPTH.portal,
    () => [props.itemId, element()],
    ([itemId, node]) => (node ? root.registerTrigger({ itemId, element: node }) : undefined),
  );

  return (
    <DialogTrigger
      {...omit(props, "itemId")}
      ref={setElement}
      render={(part) => <button {...part} data-slot="ombra-trigger" />}
    />
  );
}
