"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useReducer, useRef } from "react";
import type { ComponentPropsWithRef, Dispatch } from "react";

import {
  OmbraBackdrop,
  OmbraClose,
  OmbraContent,
  OmbraPortal,
  OmbraTitle,
} from "../../../../../registry/ombra/ombra-dialog";
import { OmbraRoot, useOmbraRoot } from "../../../../../registry/ombra/ombra-root";
import { OmbraTrigger } from "../../../../../registry/ombra/ombra-trigger";

import { photos } from "../photos";

const items = photos.slice(0, 6);
const ids = items.map((item) => item.id);

type Harness = {
  openAsks: boolean[];
  activeAsks: string[];
  clicks: string[];
  removed: string | null;
  refs: string;
  sources: string;
};

type Action =
  | { type: "open-change-asked"; open: boolean }
  | { type: "active-change-asked"; itemId: string }
  | { type: "trigger-clicked"; name: string }
  | { type: "trigger-removed"; itemId: string }
  | { type: "refs-inspected"; refs: string; sources: string };

function reducer(state: Harness, action: Action): Harness {
  switch (action.type) {
    case "open-change-asked":
      return { ...state, openAsks: [...state.openAsks, action.open] };
    case "active-change-asked":
      return { ...state, activeAsks: [...state.activeAsks, action.itemId] };
    case "trigger-clicked":
      return { ...state, clicks: [...state.clicks, action.name] };
    case "trigger-removed":
      return { ...state, removed: action.itemId };
    case "refs-inspected":
      return { ...state, refs: action.refs, sources: action.sources };
  }
}

/** A consumer component must pass the received props and ref to its DOM node. */
function CardButton(props: ComponentPropsWithRef<"button">) {
  return <button {...props} data-custom-trigger="true" />;
}

function photo(at: number) {
  const item = items[at];

  if (!item) throw new Error(`The bench has no photo ${at}.`);

  return item;
}

/** A viewer whose triggers live inside another modal dialog, such as a sheet (MAR-391). */
function SheetViewer() {
  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent className="inset-8 h-auto w-auto p-4">
        <OmbraTitle>Sheet photos</OmbraTitle>
        <OmbraClose>Close sheet photos</OmbraClose>
      </OmbraContent>
    </OmbraPortal>
  );
}

function PhotoSheet() {
  const sheetItems = items.slice(0, 2);

  return (
    <Dialog.Root>
      <Dialog.Trigger className="w-fit">Open photo sheet</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Popup
          data-testid="photo-sheet"
          className="fixed inset-y-0 right-0 z-50 grid w-80 content-start gap-3 bg-background p-6 text-foreground"
        >
          <Dialog.Title>Photo sheet</Dialog.Title>
          <OmbraRoot itemIds={sheetItems.map((item) => item.id)}>
            <div className="grid grid-cols-2 gap-3">
              {sheetItems.map((item) => (
                <OmbraTrigger key={item.id} itemId={item.id} className="block">
                  <img src={item.thumbSrc} alt={item.alt} className="aspect-square object-cover" />
                </OmbraTrigger>
              ))}
            </div>
            <SheetViewer />
          </OmbraRoot>
          <Dialog.Close className="w-fit">Close photo sheet</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Viewer({
  dispatch,
  inspect,
}: {
  dispatch: Dispatch<Action>;
  inspect: (triggerFor: ReturnType<typeof useOmbraRoot>["triggerFor"]) => void;
}) {
  const root = useOmbraRoot();
  const { activeId } = root.state;
  const at = ids.indexOf(activeId ?? "");

  return (
    <OmbraPortal>
      <OmbraBackdrop />
      <OmbraContent className="inset-8 h-auto w-auto p-4">
        <OmbraTitle>Composed photos</OmbraTitle>
        <output data-testid="active">{activeId}</output>
        <button onClick={() => root.requestActive(ids[(at + 1) % ids.length] ?? "")}>
          Next item
        </button>
        <button
          onClick={() => {
            if (activeId) dispatch({ type: "trigger-removed", itemId: activeId });
          }}
        >
          Remove current trigger
        </button>
        <button onClick={() => inspect(root.triggerFor)}>Inspect sources</button>
        <OmbraClose>Close composed photos</OmbraClose>
      </OmbraContent>
    </OmbraPortal>
  );
}

export function TriggerHarness() {
  const [state, dispatch] = useReducer(reducer, {
    openAsks: [],
    activeAsks: [],
    clicks: [],
    removed: null,
    refs: "",
    sources: "",
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const renderRef = useRef<HTMLButtonElement>(null);
  const mediaRef = useRef<HTMLSpanElement>(null);
  const [road, ridge, third, fourth, fifth, late] = [0, 1, 2, 3, 4, 5].map(photo);

  function inspect(triggerFor: ReturnType<typeof useOmbraRoot>["triggerFor"]) {
    const custom = triggerFor(ridge.id);
    const media = triggerFor(third.id);
    const plain = triggerFor(road.id);

    dispatch({
      type: "refs-inspected",
      refs: String(
        triggerRef.current !== null &&
          triggerRef.current === renderRef.current &&
          custom?.element === triggerRef.current &&
          triggerRef.current.dataset.customTrigger === "true",
      ),
      sources: [
        plain?.media?.tagName.toLowerCase(),
        media?.media === mediaRef.current ? "media-ref" : "missing",
      ].join(","),
    });
  }

  function clicked(name: string) {
    return () => dispatch({ type: "trigger-clicked", name });
  }

  const removed = (itemId: string) => state.removed === itemId;

  return (
    <main className="grid min-h-[150vh] content-start gap-6 p-8">
      <h1 className="text-2xl text-foreground">OmbraTrigger test bench</h1>
      <output
        data-testid="readout"
        data-open-asks={JSON.stringify(state.openAsks)}
        data-active-asks={JSON.stringify(state.activeAsks)}
        data-clicks={JSON.stringify(state.clicks)}
        data-refs={state.refs}
        data-sources={state.sources}
        className="font-mono text-xs text-foreground/70"
      >
        {state.openAsks.length} open asks
      </output>

      <OmbraRoot
        itemIds={ids}
        onOpenChange={(open) => dispatch({ type: "open-change-asked", open })}
        onActiveIdChange={(itemId) => dispatch({ type: "active-change-asked", itemId })}
      >
        <div className="grid max-w-xl grid-cols-3 gap-3">
          {removed(road.id) ? null : (
            <OmbraTrigger itemId={road.id} onClick={clicked("plain")} className="block">
              <img src={road.thumbSrc} alt={road.alt} className="aspect-square object-cover" />
            </OmbraTrigger>
          )}
          {removed(ridge.id) ? null : (
            <OmbraTrigger
              itemId={ridge.id}
              ref={triggerRef}
              aria-label={ridge.alt}
              data-testid="custom"
              onClick={clicked("custom")}
              render={<CardButton ref={renderRef} onClick={clicked("render")} />}
            >
              Custom card
            </OmbraTrigger>
          )}
          {removed(third.id) ? null : (
            <OmbraTrigger itemId={third.id} mediaRef={mediaRef} aria-label={third.alt}>
              <span
                ref={(node) => {
                  mediaRef.current = node;
                  // Through CSSOM, which a strict style CSP allows, not a `style` prop (MAR-593).
                  node?.style.setProperty("background-image", `url(${third.thumbSrc})`);
                }}
                className="block aspect-square bg-cover"
              />
            </OmbraTrigger>
          )}
          <OmbraTrigger itemId={fourth.id} disabled aria-label={fourth.alt}>
            Disabled
          </OmbraTrigger>
          <OmbraTrigger
            itemId={fifth.id}
            aria-label={fifth.alt}
            onClick={(event) => {
              clicked("cancel")();
              event.preventBaseUIHandler();
            }}
          >
            Cancelled
          </OmbraTrigger>
          {/* Mounts in the same update that selects its item. */}
          {state.activeAsks.at(-1) === late.id ? (
            <OmbraTrigger itemId={late.id} aria-label={late.alt}>
              Late
            </OmbraTrigger>
          ) : null}
        </div>
        <Viewer dispatch={dispatch} inspect={inspect} />
      </OmbraRoot>
      <PhotoSheet />
    </main>
  );
}
