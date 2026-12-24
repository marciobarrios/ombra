<!--
@component
The button that opens its item. The morph flies from the first image inside it, or from `mediaRef`.
-->
<script lang="ts">
  import { DialogTrigger } from "@ui-sdk/svelte/dialog";
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  import { useOmbraRoot } from "./ombra-context";

  type Props = Omit<HTMLButtonAttributes, "children" | "disabled"> & {
    /** The item this trigger opens: its stable ID, not its position. */
    itemId: string;
    /** The thumbnail to fly from, for markup such as a poster that shares a box with its badge. */
    mediaRef?: HTMLElement | null;
    /**
     * The key the press carries to the viewer, such as the ID of the message the photo belongs
     * to. The root builds its collection from it. Without one, the current collection stays.
     */
    payload?: string;
    disabled?: boolean;
    children?: Snippet;
  };

  let { itemId, mediaRef, payload, children: content, ...props }: Props = $props();

  const { root } = useOmbraRoot();

  const register = (element: HTMLElement) => {
    const id = itemId;

    return untrack(() =>
      root.registerTrigger({
        itemId: id,
        element,
        media: () => mediaRef ?? null,
        payload: () => payload,
      }),
    );
  };
</script>

<DialogTrigger {...props}>
  {#snippet render({ props: part })}
    <button {...part} data-slot="ombra-trigger" {@attach register}>
      {@render content?.()}
    </button>
  {/snippet}
</DialogTrigger>
