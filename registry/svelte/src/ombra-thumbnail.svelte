<!--
@component
Goes to its item, and carries `data-active` and `aria-current` while that item is active. In a strip,
only the thumbnails near view mount their content, unless it may be their name: give each an
`aria-label` in the reader's language.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  import OmbraAction from "./ombra-action.svelte";
  import { useOmbraRoot, useOmbraStrip } from "./ombra-context";

  type Props = Omit<HTMLButtonAttributes, "children"> & {
    /** The item this thumbnail goes to: the trigger's `itemId`. */
    itemId: string;
    children?: Snippet;
  };

  let { itemId, children, ...props }: Props = $props();

  const context = useOmbraRoot();
  const watchStrip = useOmbraStrip();
  const active = $derived(context.gallery.activeId === itemId);

  let near = $state(false);

  const mounted = $derived(
    !watchStrip ||
      near ||
      active ||
      !props["aria-label"]?.trim() ||
      props["aria-labelledby"] != null,
  );

  const watch = (element: HTMLElement) =>
    untrack(() =>
      watchStrip?.(element, (isNear) => {
        near = isNear;
      }),
    );
</script>

<OmbraAction
  aria-current={active ? "true" : undefined}
  {...props}
  slot="ombra-thumbnail"
  data-active={active ? "true" : "false"}
  classes="size-11 shrink-0 snap-center overflow-hidden rounded-lg border-2 border-transparent p-0 opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-current data-[active=true]:border-current data-[active=true]:opacity-100"
  onpress={() => {
    context.goTo(itemId);
  }}
  {@attach watch}
>
  {#if mounted}{@render children?.()}{/if}
</OmbraAction>
