/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

export type OmbraChromeProps = Omit<JSX.IntrinsicElements["div"], "children" | "style"> & {
  children?: JSX.Element;
};

/**
 * A region of controls a tap on the photo hides, and a second tap shows. While it is hidden it stays
 * in the tab order: focus inside it shows it again. Ombra's CSS fades it without changing its box.
 */
export function OmbraChrome(props: OmbraChromeProps) {
  return (
    <div {...omit(props, "children")} data-slot="ombra-chrome">
      {props.children}
    </div>
  );
}
