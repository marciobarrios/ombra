import { photos } from "../photos";
import type { SpikePhoto } from "../photos";

import type { HarnessAction, Section } from "./harness-actions";

export const initialItems = photos.slice(0, 5);

/** What the parents of the bench's galleries hold. The React and Svelte benches share it. */
export type Harness = {
  controlled: {
    items: readonly SpikePhoto[];
    open: boolean;
    activeId: string | null;
    allowOpen: boolean;
    allowActive: boolean;
    allowClose: boolean;
    openAsks: boolean[];
    activeAsks: string[];
  };
  free: { items: readonly SpikePhoto[]; openAsks: boolean[]; activeAsks: string[] };
  openOnly: { open: boolean; openAsks: boolean[] };
  /** Controlled open with View Transition morphs, so a close can arrive mid-transition. */
  vt: { open: boolean; openAsks: boolean[] };
  activeOnly: { activeId: string | null };
};

export const initialHarness: Harness = {
  controlled: {
    items: initialItems,
    open: false,
    activeId: initialItems[0]?.id ?? null,
    allowOpen: true,
    allowActive: true,
    allowClose: true,
    openAsks: [],
    activeAsks: [],
  },
  free: { items: initialItems, openAsks: [], activeAsks: [] },
  openOnly: { open: false, openAsks: [] },
  vt: { open: false, openAsks: [] },
  activeOnly: { activeId: initialItems[0]?.id ?? null },
};

function withItems(state: Harness, section: Section, items: readonly SpikePhoto[]): Harness {
  return section === "free"
    ? { ...state, free: { ...state.free, items } }
    : { ...state, controlled: { ...state.controlled, items } };
}

export function harnessReducer(state: Harness, action: HarnessAction): Harness {
  const { controlled } = state;

  switch (action.type) {
    case "open-change-asked": {
      if (action.section === "openOnly") {
        const allowed = action.open ? controlled.allowOpen : controlled.allowClose;
        const openAsks = [...state.openOnly.openAsks, action.open];

        return {
          ...state,
          openOnly: { openAsks, open: allowed ? action.open : state.openOnly.open },
        };
      }

      if (action.section === "vt") {
        return {
          ...state,
          vt: { open: action.open, openAsks: [...state.vt.openAsks, action.open] },
        };
      }

      if (action.section === "free") {
        return {
          ...state,
          free: { ...state.free, openAsks: [...state.free.openAsks, action.open] },
        };
      }

      const openAsks = [...controlled.openAsks, action.open];
      const allowed = action.open ? controlled.allowOpen : controlled.allowClose;
      const open = allowed ? action.open : controlled.open;

      return { ...state, controlled: { ...controlled, openAsks, open } };
    }

    case "active-change-asked": {
      if (action.section === "free") {
        const activeAsks = [...state.free.activeAsks, action.itemId];

        return { ...state, free: { ...state.free, activeAsks } };
      }

      const activeAsks = [...controlled.activeAsks, action.itemId];
      const activeId = controlled.allowActive ? action.itemId : controlled.activeId;

      return { ...state, controlled: { ...controlled, activeAsks, activeId } };
    }

    case "policy-changed":
      return {
        ...state,
        controlled: {
          ...controlled,
          allowOpen: action.allowOpen ?? controlled.allowOpen,
          allowActive: action.allowActive ?? controlled.allowActive,
          allowClose: action.allowClose ?? controlled.allowClose,
        },
      };

    case "parent-opened":
      if (action.section === "vt") return { ...state, vt: { ...state.vt, open: true } };

      if (action.section === "openOnly") {
        return { ...state, openOnly: { ...state.openOnly, open: true } };
      }

      return {
        ...state,
        controlled: { ...controlled, open: true, activeId: action.activeId ?? controlled.activeId },
      };

    case "parent-closed":
      if (action.section === "vt") return { ...state, vt: { ...state.vt, open: false } };

      return { ...state, controlled: { ...controlled, open: false } };

    case "parent-selected":
      if (action.section === "activeOnly") {
        return { ...state, activeOnly: { activeId: action.activeId } };
      }

      return { ...state, controlled: { ...controlled, activeId: action.activeId } };

    case "items-reversed":
      return withItems(state, action.section, [...state[action.section].items].reverse());

    case "items-rebuilt":
      return withItems(
        state,
        action.section,
        state[action.section].items.map((item) => ({ ...item })),
      );

    case "items-added": {
      const current = state[action.section].items;
      const added = photos.filter((photo) => !current.includes(photo)).slice(0, action.count);

      return withItems(
        state,
        action.section,
        action.at === "start" ? [...added, ...current] : [...current, ...added],
      );
    }

    case "item-removed":
      return withItems(
        state,
        action.section,
        state[action.section].items.filter((item) => item.id !== action.itemId),
      );

    case "items-cleared":
      return withItems(state, action.section, []);
  }
}
