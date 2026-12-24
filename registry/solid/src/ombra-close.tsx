/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { DialogClose } from "@ui-sdk/solid/dialog";
import { cn } from "cn";
import { omit } from "solid-js";

import { ACTION_CLASSES } from "./ombra-context";

export type OmbraCloseProps = Omit<
  JSX.IntrinsicElements["button"],
  "children" | "class" | "disabled" | "style" | "value"
> & {
  class?: string | undefined;
  disabled?: boolean;
  children?: JSX.Element;
};

/** Closes the viewer. Give it visible text or an `aria-label` in the reader's language. */
export function OmbraClose(props: OmbraCloseProps) {
  return (
    <DialogClose
      {...omit(props, "class")}
      render={(part) => (
        <button {...part} data-slot="ombra-close" class={cn(ACTION_CLASSES, props.class)} />
      )}
    />
  );
}
