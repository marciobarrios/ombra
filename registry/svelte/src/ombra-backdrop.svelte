<!--
@component
The viewer's surface, behind its content.
-->
<script lang="ts">
  import { DialogBackdrop } from "@ui-sdk/svelte/dialog";
  import { cn } from "cn";
  import { untrack } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  import { SURFACE_CLASSES, useOmbraViewer } from "./ombra-context";

  let { class: className, ...props }: Omit<HTMLAttributes<HTMLDivElement>, "children"> = $props();

  const context = useOmbraViewer();
  const { driver } = context.viewer;

  const mount = (node: HTMLElement) => {
    untrack(() => {
      driver.mount("backdrop", node);
    });

    return () => {
      driver.mount("backdrop", null);
    };
  };
</script>

<DialogBackdrop {...props}>
  {#snippet render({ props: part })}
    <div
      {...part}
      data-slot="ombra-backdrop"
      data-phase={context.attributes["data-phase"]}
      class={cn(SURFACE_CLASSES, "bg-(--ombra-surface)", className)}
      {@attach mount}
    ></div>
  {/snippet}
</DialogBackdrop>
