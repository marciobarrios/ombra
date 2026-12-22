<!--
@component
The dialog, as large as the viewport. It publishes `--ombra-pull` and `--ombra-zoom` for the styles
of what it holds.
-->
<script lang="ts">
  import { DialogContent } from "@ui-sdk/svelte/dialog";
  import { cn } from "cn";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { SURFACE_CLASSES, useOmbraViewer } from "./ombra-context";

  type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    "data-slot"?: string;
    children?: Snippet;
  };

  let {
    class: className,
    "data-slot": slot = "ombra-content",
    onkeydown,
    children: content,
    ...props
  }: Props = $props();

  const context = useOmbraViewer();
  const { viewer } = context;
  let element: HTMLElement | null = null;

  const mount = (node: HTMLElement) => {
    element = node;
    untrack(() => {
      viewer.mountPopup(node);
    });

    return () => {
      element = null;
      viewer.mountPopup(null);
    };
  };
</script>

<!-- `inline`, because the photo in flight is a child of the body: it would pass under a dialog in
the browser's top layer. The core returns focus, with a ring only after a keyboard close. -->
<DialogContent
  {...props}
  inline
  initialFocus={() => element?.querySelector("[data-slot=ombra-close]") ?? element}
  finalFocus="none"
  onkeydown={(event) => {
    // The consumer's handler runs first: preventing a key replaces the viewer's shortcut.
    onkeydown?.(event);
    viewer.keydown(event, event.currentTarget);
  }}
>
  {#snippet render({ props: part })}
    <div
      {...part}
      {...context.attributes}
      data-slot={slot}
      class={cn(
        SURFACE_CLASSES,
        "m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden border-0 bg-transparent p-0 text-(--ombra-ink) outline-none [--ombra-zoom:1]",
        className,
      )}
      {@attach mount}
    >
      {@render content?.()}
    </div>
  {/snippet}
</DialogContent>
