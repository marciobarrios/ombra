/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { DialogDescription } from "@ui-sdk/solid/dialog";
import { cn } from "cn";
import { Show, omit } from "solid-js";

export type OmbraCaptionProps = Omit<
  JSX.IntrinsicElements["div"],
  "children" | "class" | "style"
> & {
  /**
   * Whether this caption describes the dialog. A second visible copy, such as one in each slide,
   * passes false: a dialog has one description.
   */
  described?: boolean;
  class?: string | undefined;
  children?: JSX.Element;
};

/**
 * The active photo's caption. It is the dialog's description, and one line tall, so a longer caption
 * is cut instead of pushing the photo or the controls.
 */
export function OmbraCaption(props: OmbraCaptionProps) {
  // Overflow stays hidden: Safari requires a scrollable caption to be keyboard-focusable.
  const classes = () =>
    cn(
      "box-border h-5 touch-none overflow-hidden px-1 text-center text-sm leading-5 text-ellipsis whitespace-nowrap text-(--ombra-ink)/80",
      props.class,
    );

  return (
    <Show
      when={props.described ?? true}
      fallback={
        <div
          {...omit(props, "described", "class", "children")}
          data-slot="ombra-caption"
          class={classes()}
        >
          {props.children}
        </div>
      }
    >
      <DialogDescription
        {...omit(props, "described", "class")}
        render={(part) => <div {...part} data-slot="ombra-caption" class={classes()} />}
      />
    </Show>
  );
}
