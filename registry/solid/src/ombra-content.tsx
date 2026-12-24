/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { DialogContent } from "@ui-sdk/solid/dialog";
import { cn } from "cn";
import { omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, SURFACE_CLASSES, ViewerContext, createElementSignal } from "./ombra-context";

export type OmbraContentProps = Omit<
  JSX.IntrinsicElements["div"],
  "children" | "class" | "onKeyDown" | "ref" | "style"
> & {
  class?: string | undefined;
  "data-slot"?: string;
  /** Runs first: preventing a key replaces the viewer's shortcut. */
  onKeyDown?: (event: KeyboardEvent & { currentTarget: HTMLDivElement }) => void;
  children?: JSX.Element;
};

/**
 * The dialog, as large as the viewport. It publishes `--ombra-pull` and `--ombra-zoom` for the
 * styles of what it holds.
 */
export function OmbraContent(props: OmbraContentProps) {
  const { effect } = useContext(RootContext);
  const { viewer, attributes } = useContext(ViewerContext);
  const [element, setElement] = createElementSignal<HTMLDivElement>();

  effect(
    DEPTH.surface,
    () => [element()],
    ([node]) => {
      if (!node) return;

      viewer.mountPopup(node);

      return () => {
        viewer.mountPopup(null);
      };
    },
  );

  // `inline`, because the photo in flight is a child of the body: it would pass under a dialog in
  // the browser's top layer. The core returns focus, with a ring only after a keyboard close.
  return (
    <DialogContent
      {...omit(props, "class", "data-slot", "onKeyDown")}
      inline
      initialFocus={() =>
        element()?.querySelector<HTMLElement>("[data-slot=ombra-close]") ?? element()
      }
      finalFocus="none"
      onKeyDown={(event) => {
        props.onKeyDown?.(event);
        viewer.keydown(event, event.currentTarget);
      }}
      ref={setElement}
      render={(part) => (
        <div
          {...part}
          {...attributes}
          data-slot={props["data-slot"] ?? "ombra-content"}
          class={cn(
            SURFACE_CLASSES,
            "m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden border-0 bg-transparent p-0 text-(--ombra-ink) outline-none [--ombra-zoom:1]",
            props.class,
          )}
        />
      )}
    />
  );
}
