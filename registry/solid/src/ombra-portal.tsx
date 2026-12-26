/** @jsxImportSource @solidjs/web */
import { Portal, isServer } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { chromeReducer } from "@useombra/core/chrome-tap";
import type { ChromeVisibility } from "@useombra/core/chrome-tap";
import { activeIndex, isOpen } from "@useombra/core/gallery-state";
import type { MorphSettings } from "@useombra/core/morph-driver";
import {
  morphFallbackSnapshot,
  sessionMorphEngine,
  subscribeMorphFallback,
} from "@useombra/core/morph-fallback";
import { createViewer, gestureReducer, initialGestures } from "@useombra/core/viewer";
import type { GestureAction } from "@useombra/core/viewer";
import { Show, createMemo, createSignal, flush, onCleanup, onSettled, useContext } from "solid-js";

import { DEPTH } from "./effects";
import { RootContext, ViewerContext, createElementSignal } from "./ombra-context";

/**
 * Runs the viewer: the morphs, the pull to dismiss, the keyboard and the chrome. It mounts its
 * parts in the body while the viewer is open. One portal per root.
 */
export function OmbraPortal(props: { children?: JSX.Element }) {
  const context = useContext(RootContext);
  const { root, effect } = context;

  // The core also reports these as a part unmounts, which Solid counts as a write from a component.
  const [chrome, setChrome] = createSignal<ChromeVisibility>("shown", { ownedWrite: true });
  const [gestures, setGestures] = createSignal(initialGestures, { ownedWrite: true });
  const [track, setTrack] = createElementSignal();

  // Changes when this session falls back to a cheaper morph.
  const [fallback, setFallback] = createSignal(morphFallbackSnapshot());

  onSettled(() =>
    subscribeMorphFallback(() => {
      setFallback(morphFallbackSnapshot());
    }),
  );

  // The morph asked for, or the cheaper one this session fell back to.
  const engine = createMemo(() =>
    context.reduced ? "fade" : sessionMorphEngine(context.morph, fallback(), context.morphFallback),
  );

  const viewing = createMemo(() => isOpen(context.gallery));

  // Bumped as a zoom surface mounts or leaves, so `surface` looks for it again.
  const [zooms, setZooms] = createSignal(0);

  onSettled(() =>
    root.subscribeZoom(() => {
      setZooms((count) => count + 1);
    }),
  );

  // The active slide's zoom surface. It mounts after its slide, and a slide can lose it.
  const surface = createMemo(() => {
    zooms();

    const { activeId } = context.gallery;

    return activeId === null ? null : root.zoomFor(activeId);
  });

  const settings = createMemo<MorphSettings>(() => ({
    phase: context.gallery.phase,
    ids: context.gallery.itemIds,
    index: Math.max(0, activeIndex(context.gallery)),
    engine: context.morph,
    fallback: context.morphFallback,
    reduced: context.reduced,
    slow: context.slow,
    spring: false,
  }));

  const sendGesture = (action: GestureAction) => {
    setGestures((state) => gestureReducer(state, action));
  };

  const viewer = createViewer({
    // Solid keeps the last rendered value until it flushes, which is what the core reads.
    settings: {
      get current() {
        return settings();
      },
    },
    parts: { current: root },
    chrome: {
      get current() {
        return chrome();
      },
    },
    sendChrome: (action) => {
      setChrome((shown) => chromeReducer(shown, action));
    },
    send: context.send,
    // A view transition captures the page as its update returns.
    commit: (action) => {
      flush(() => {
        context.send(action);
      });
    },
    onZoomChange: (above) => {
      sendGesture({ type: above ? "zoom-entered" : "zoom-left" });
    },
    onPullChange: (held) => {
      sendGesture({ type: held ? "pull-started" : "pull-ended" });
    },
  });

  const { driver } = viewer;

  context.viewer.current = viewer;

  // These run in this order after each render, once the parts' own have run. It is the order
  // `viewer.ts` asks for, so keep it.
  effect(
    DEPTH.portal,
    () => [viewing()],
    ([open]) => (open ? viewer.guardPageZoom() : undefined),
  );

  // A zoom ends with the surface it was on.
  effect(
    DEPTH.portal,
    () => [context.gallery.activeId, surface()],
    ([activeId]) => {
      viewer.rendered(activeId);
    },
  );

  effect(
    DEPTH.portal,
    () => [context.gallery.phase, context.gallery.epoch],
    ([phase]) => driver.run(phase),
  );

  let shown = false;

  // The dialog is off the page by now, so the page can take focus again.
  effect(
    DEPTH.portal,
    () => [viewing()],
    ([open]) => {
      if (shown && !open) driver.returnFocus();

      shown = open;
    },
  );

  effect(
    DEPTH.portal,
    () => [],
    () =>
      root.subscribeSlides(() => {
        setTrack(root.slides()?.element ?? null);
      }),
  );

  effect(
    DEPTH.portal,
    () => [context.gallery, gestures(), track()],
    () => {
      viewer.bindGestures();
    },
  );

  effect(
    DEPTH.portal,
    () => [viewing()],
    ([open]) => (open ? driver.watchInput() : undefined),
  );

  // Solid cleans up after a server render too, where there is no page to clean.
  onCleanup(() => {
    if (isServer) return;

    viewer.unbindGestures();
    driver.destroy();

    // A replacement portal has already set its own.
    if (context.viewer.current === viewer) context.viewer.current = null;
  });

  return (
    <ViewerContext
      value={{
        viewer,
        attributes: {
          get "data-engine"() {
            return engine();
          },
          get "data-phase"() {
            return context.gallery.phase;
          },
          get "data-chrome"() {
            return chrome();
          },
          get "data-zoomed"() {
            return gestures().zoomed ? "true" : "false";
          },
          get "data-pulling"() {
            return gestures().pulling ? "true" : "false";
          },
        },
        get zoomable() {
          return surface() !== null;
        },
        get zoomed() {
          return gestures().zoomed;
        },
      }}
    >
      {/* The element stays in the body while the viewer is closed. The parts would otherwise mount
          before it moved there, and a scroller that moves in the page loses its scroll position. */}
      <Portal>
        <div data-slot="ombra-portal">
          <Show when={viewing()}>{props.children}</Show>
        </div>
      </Portal>
    </ViewerContext>
  );
}
