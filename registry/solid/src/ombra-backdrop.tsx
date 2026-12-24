/** @jsxImportSource @solidjs/web */
import type { JSX } from "@solidjs/web";
import { DialogBackdrop } from "@ui-sdk/solid/dialog";
import { cn } from "cn";
import { omit, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, SURFACE_CLASSES, ViewerContext, createElementSignal } from "./ombra-context";

export type OmbraBackdropProps = Omit<
  JSX.IntrinsicElements["div"],
  "children" | "class" | "ref" | "style"
> & { class?: string | undefined };

/** The viewer's surface, behind its content. */
export function OmbraBackdrop(props: OmbraBackdropProps) {
  const { effect } = useContext(RootContext);
  const context = useContext(ViewerContext);
  const { driver } = context.viewer;
  const [element, setElement] = createElementSignal<HTMLDivElement>();

  effect(
    DEPTH.surface,
    () => [element()],
    ([node]) => {
      if (!node) return;

      driver.mount("backdrop", node);

      return () => {
        driver.mount("backdrop", null);
      };
    },
  );

  return (
    <DialogBackdrop
      {...omit(props, "class")}
      ref={setElement}
      render={(part) => (
        <div
          {...part}
          data-slot="ombra-backdrop"
          data-phase={context.attributes["data-phase"]}
          class={cn(SURFACE_CLASSES, "bg-(--ombra-surface)", props.class)}
        />
      )}
    />
  );
}
