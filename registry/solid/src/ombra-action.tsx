/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { keepFocusInDialog } from "@useombra/core/focus-return";
import { cn } from "cn";
import { omit } from "solid-js";

import { ACTION_CLASSES } from "./ombra-context";

type ButtonEvent<Kind extends Event> = Kind & { currentTarget: HTMLButtonElement };

/** What a control takes. Its content and its name are the caller's. */
export type OmbraControlProps = Omit<
  JSX.IntrinsicElements["button"],
  "children" | "class" | "disabled" | "onBlur" | "onClick" | "style"
> & {
  class?: string | undefined;
  /** Turns the control off. It is also off while it has nothing to do. */
  disabled?: boolean | undefined;
  /** Runs first: `preventDefault()` in it cancels the control's own action. */
  onClick?: ((event: ButtonEvent<MouseEvent>) => void) | undefined;
  onBlur?: ((event: ButtonEvent<FocusEvent>) => void) | undefined;
  children?: JSX.Element;
};

export type OmbraActionProps = OmbraControlProps & {
  slot: string;
  /** The control has nothing to do. */
  off?: boolean;
  onPress: () => void;
  /** Default classes, before the caller's. */
  classes?: string;
};

/** The button behind the viewer's controls. */
export function OmbraAction(props: OmbraActionProps) {
  const inactive = () => props.off === true || props.disabled === true;

  return (
    <button
      type="button"
      {...omit(
        props,
        "slot",
        "off",
        "onPress",
        "classes",
        "class",
        "disabled",
        "onClick",
        "onBlur",
        "children",
      )}
      data-slot={props.slot}
      data-disabled={inactive() ? "" : undefined}
      disabled={inactive()}
      class={cn(props.classes ?? ACTION_CLASSES, props.class)}
      onClick={(event) => {
        props.onClick?.(event);

        if (!event.defaultPrevented) props.onPress();
      }}
      onBlur={(event) => {
        const { currentTarget, relatedTarget } = event;

        props.onBlur?.(event);
        keepFocusInDialog(currentTarget, relatedTarget);
      }}
    >
      {props.children}
    </button>
  );
}
