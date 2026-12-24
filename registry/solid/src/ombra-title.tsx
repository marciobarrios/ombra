/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { DialogTitle } from "@ui-sdk/solid/dialog";

export type OmbraTitleProps = Omit<JSX.IntrinsicElements["h2"], "children" | "style"> & {
  children?: JSX.Element;
};

/** The dialog's name. Add `sr-only` to name it without showing the text. */
export function OmbraTitle(props: OmbraTitleProps) {
  return <DialogTitle {...props} render={(part) => <h2 {...part} data-slot="ombra-title" />} />;
}
