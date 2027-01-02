<!--
Holds the gallery's state and the items its parts register, and opens and closes the dialog.
Renders no element of its own. `v-model:open`, `v-model:active-id` and `v-model:payload` control it.
-->
<script setup lang="ts">
import { activeFor, collectionOf, createGalleryRoot } from "@useombra/core/gallery-root";
import type { LastSeen, RootCommit, RootItemIds } from "@useombra/core/gallery-root";
import { createGalleryState, galleryReducer, isOpen } from "@useombra/core/gallery-state";
import type { GalleryAction, GalleryState } from "@useombra/core/gallery-state";
import type { Cell } from "@useombra/core/live";
import type { OmbraMorphFallback } from "@useombra/core/morph-fallback";
import type { RevealResult } from "@useombra/core/reveal-wait";
import type { MorphEngine } from "@useombra/core/types";
import { navigateTo, stepFrom } from "@useombra/core/viewer";
import type { Viewer } from "@useombra/core/viewer";
import { Dialog } from "@ui-sdk/vue/dialog";
import { computed, onMounted, onUnmounted, provide, shallowRef, watch } from "vue";

import { registerPullProperty } from "../../ombra/register-pull-property";
import { provideEffects } from "./effects";
import { RootKey } from "./ombra-context";

registerPullProperty();

const props = withDefaults(
  defineProps<{
    /**
     * The collection, in navigation order. A function builds it from the payload of the trigger
     * pressed, so one root can hold a gallery per message or post.
     */
    itemIds?: RootItemIds;
    /** The morph between a trigger and the viewer. Reduced motion always fades. */
    morph?: MorphEngine;
    /** `auto` steps down to a cheaper morph on a device that cannot keep up. */
    morphFallback?: OmbraMorphFallback;
    /** Triples every morph's duration, to inspect one frame by frame. */
    slow?: boolean;
    /** Controlled open state. A closing viewer already counts as closed. */
    open?: boolean | undefined;
    defaultOpen?: boolean;
    /** Controlled active item. */
    activeId?: string | null | undefined;
    defaultActiveId?: string | null;
    /**
     * Brings back an item whose trigger is not mounted, such as a row a virtualized list left out:
     * scroll the list to it. Called when the active item changes while the viewer is open, and
     * when it closes. The close waits a few frames for the trigger, or for a returned Promise
     * first, and morphs onto it. Return `false` when the item cannot be shown, and the close fades
     * at once.
     */
    revealItem?: (itemId: string) => RevealResult;
    /** Controlled payload. Null when no gallery is chosen. */
    payload?: string | null | undefined;
    /** The payload before any trigger is pressed, so a deep-linked viewer opens on its gallery. */
    defaultPayload?: string | null;
  }>(),
  {
    morph: "flip",
    morphFallback: "auto",
    slow: false,
    // Vue reads an absent boolean as false, which would control the root.
    open: undefined,
    defaultOpen: false,
    defaultActiveId: null,
    defaultPayload: null,
  },
);

const emit = defineEmits<{
  /**
   * The viewer asks to open or close. A controlled parent may ignore it, or answer later: a
   * request made from a trigger is kept for about a second.
   */
  "update:open": [open: boolean];
  /** The viewer asks to show another item. A controlled parent may ignore it. */
  "update:activeId": [itemId: string];
  /**
   * A trigger with another payload asks to open. The open waits for the payload: a controlled
   * parent that keeps its own refuses it.
   */
  "update:payload": [payload: string];
}>();

const effect = provideEffects();

const REDUCED = "(prefers-reduced-motion: reduce)";
const reduced = shallowRef(typeof window !== "undefined" && window.matchMedia(REDUCED).matches);

onMounted(() => {
  const query = window.matchMedia(REDUCED);

  const follow = () => {
    reduced.value = query.matches;
  };

  follow();
  query.addEventListener("change", follow);
  onUnmounted(() => {
    query.removeEventListener("change", follow);
  });
});

const viewer: Cell<Viewer | null> = { current: null };

// The root's own state. A controlled item or payload can differ from the one it holds.
const own = shallowRef(createGalleryState(props.defaultActiveId, props.defaultPayload));

const send = (action: GalleryAction) => {
  own.value = galleryReducer(own.value, action);
};

const requested = computed(() =>
  props.activeId === undefined ? own.value.activeId : props.activeId,
);

const payload = computed(() => (props.payload === undefined ? own.value.payload : props.payload));

// The collection the requested item was last seen in, so a controlled item that was removed
// resolves to its neighbour before the parent has picked one.
let seen: LastSeen = null;

const activeId = computed(() => {
  const resolved = activeFor(requested.value, own.value.itemIds, seen);

  seen = resolved.seen;

  return resolved.activeId;
});

const gallery = computed((): GalleryState =>
  activeId.value === own.value.activeId && payload.value === own.value.payload
    ? own.value
    : { ...own.value, activeId: activeId.value, payload: payload.value },
);

const root = createGalleryRoot({
  send,
  driver: () => viewer.current?.driver ?? null,
  // UI SDK gives a modal dialog's triggers no `aria-expanded`, and the core returns focus.
  owner: () => undefined,
  warn: (message) => {
    console.warn(`Ombra: ${message}`);
  },
});

// Counts the triggers that mounted. An open needs its item's trigger, so one that mounts late
// commits again, and an open still waiting on it runs.
const mounted = shallowRef(0);

const registerTrigger: typeof root.registerTrigger = (trigger) => {
  mounted.value += 1;

  return root.registerTrigger(trigger);
};

const behavior = (): ScrollBehavior => (reduced.value ? "auto" : "smooth");

provide(RootKey, {
  root: { ...root, registerTrigger },
  get gallery() {
    return gallery.value;
  },
  get morph() {
    return props.morph;
  },
  get morphFallback() {
    return props.morphFallback;
  },
  get slow() {
    return props.slow;
  },
  get reduced() {
    return reduced.value;
  },
  send,
  viewer,
  goTo: (itemId) => {
    if (viewer.current) navigateTo(viewer.current.navigation(), itemId, behavior());
  },
  step: (by) => {
    if (viewer.current) stepFrom(viewer.current.navigation(), by, behavior());
  },
});

// UI SDK checks that each trigger has a name in a task after it mounts, and the opening morph hides
// the thumbnail that names one. So a gallery that starts open opens in the task after that check.
const named = shallowRef(false);

onMounted(() => {
  const checked = setTimeout(() => {
    named.value = true;
  });

  onUnmounted(() => {
    clearTimeout(checked);
  });
});

const commitNow = (): RootCommit => ({
  phase: own.value.phase,
  itemIds: own.value.itemIds,
  payload: payload.value,
  open: props.open && named.value,
  defaultOpen: props.defaultOpen && named.value,
  activeId: activeId.value,
  activeProp: props.activeId,
});

// What the parts last rendered, so a change made by an effect commits in the next render, once the
// parts have it too, and not halfway through this one.
const commit = shallowRef(commitNow());

// Before the page changes, so the parts' effects read this render's values.
watch(
  () => ({
    // Commits again for a trigger that mounts late.
    mounted: mounted.value,
    commit: commitNow(),
    requested: requested.value,
    props: {
      controlledOpen: props.open !== undefined,
      controlledActive: props.activeId !== undefined,
      controlledPayload: props.payload !== undefined,
      revealItem: props.revealItem,
      itemIds: props.itemIds,
    },
  }),
  (next) => {
    const { phase, activeId: shown, payload: key, activeProp } = next.commit;

    root.rendered(
      { phase, activeId: shown, payload: key, requested: next.requested, activeProp },
      {
        ...next.props,
        onOpenChange: (open) => {
          emit("update:open", open);
        },
        onActiveIdChange: (itemId) => {
          emit("update:activeId", itemId);
        },
        onPayloadChange: (asked) => {
          emit("update:payload", asked);
        },
      },
    );
    commit.value = next.commit;
  },
  { flush: "pre", immediate: true },
);

const collection = computed(() => collectionOf(props.itemIds, payload.value));

// By content, so a list the parent builds anew with the same IDs registers once.
const itemKey = computed(() => JSON.stringify(collection.value));

effect(
  () => [itemKey.value],
  () => {
    const stops = (collection.value ?? []).map((itemId) => root.registerItem(itemId));

    root.flush();

    return () => {
      for (const stop of stops) stop();
    };
  },
);

effect(
  () => [commit.value],
  () => {
    root.committed(commit.value);
  },
);

const warnUnmatched = (prop: "activeId" | "defaultActiveId", itemId: string) => {
  root.warnOnce(`unmatched:${itemId}`, `${prop} "${itemId}" matches no registered item.`);
};

effect(
  () => [props.activeId, own.value.itemIds],
  () => {
    const { itemIds } = own.value;
    const itemId = props.activeId;

    if (itemId === undefined || itemId === null || itemIds.length === 0) return;

    if (!itemIds.includes(itemId) && seen?.itemId !== itemId) warnUnmatched("activeId", itemId);
  },
);

// Checked once, against the first items that register.
let defaultChecked = false;

effect(
  () => [own.value.itemIds],
  () => {
    const { itemIds } = own.value;

    if (defaultChecked || itemIds.length === 0) return;

    defaultChecked = true;

    if (props.activeId !== undefined || props.defaultActiveId === null) return;

    if (!itemIds.includes(props.defaultActiveId)) {
      warnUnmatched("defaultActiveId", props.defaultActiveId);
    }
  },
);

// The page behind follows the viewer: an active item with no trigger mounted, such as a row a
// virtualized list left out, asks the consumer to bring it back, so a close finds it in place.
effect(
  () => [own.value.phase, activeId.value],
  () => {
    if (own.value.phase !== "open" || activeId.value === null) return;

    if (!root.triggerFor(activeId.value)) root.revealItem(activeId.value);
  },
);

onUnmounted(() => {
  root.destroy();
});

// The gallery's phase decides when the dialog opens and closes, so UI SDK only asks.
function openChange(next: boolean, details: { cancel: () => void; event?: Event | undefined }) {
  details.cancel();

  if (!next) {
    root.requestClose();

    return;
  }

  const target = details.event?.target;
  const trigger = target instanceof Element ? target.closest("button") : null;

  if (trigger) root.triggerPressed(trigger);
}
</script>

<template>
  <Dialog :open="isOpen(gallery)" @open-change="openChange">
    <slot />
  </Dialog>
</template>
