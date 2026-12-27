"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import {
  Suspense,
  createContext,
  startTransition,
  use,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import type { ComponentPropsWithRef } from "react";

import { ACTION_CLASSES } from "./ombra-controls";
import { useOmbraRoot, useOptionalOmbraRoot } from "./ombra-root";
import { useReducerWithBailout } from "./use-reducer-with-bailout";
import { useOmbraViewer } from "./ombra-viewer";

/** Keep the viewer and Safari's bars on the page's own surface (MAR-105). */
const VIEWER_THEME =
  "[--ombra-surface:var(--color-background,white)] [--ombra-ink:var(--color-foreground,black)]";

/**
 * Runtime values for consumer styles. `--ombra-pull` is the signed pull progress, -1 to 1
 * (negative while the photo is pushed up). It reads the pull's live value on the root, so a
 * drag re-renders nothing.
 */
const PULL_VAR = "[--ombra-pull:var(--ombra-pull-live,0)]";

/** `--ombra-zoom` is the active photo's scale, 1 at its fitted size. The zoom gesture writes it. */
const ZOOM_VAR = "[--ombra-zoom:1]";

/**
 * Printing with the viewer open prints the page behind it. A fixed viewer would repeat on
 * every sheet and cover the page.
 */
const PRINT_HIDDEN = "print:hidden";

export type OmbraPortalProps = ComponentPropsWithRef<typeof Dialog.Portal> & {
  /**
   * Renders the parts once before the first open, into a document with no window and without
   * committing them, so the first open runs code the browser has already compiled. Leave it off
   * when a part reaches the page while it renders: `ReactDOM.preload` (Next.js `Image` with
   * `preload`), or a portal into `document.body`. Defaults to false.
   */
  warmUp?: boolean;
};

export type OmbraBackdropProps = ComponentPropsWithRef<typeof Dialog.Backdrop>;

export type OmbraContentProps = ComponentPropsWithRef<typeof Dialog.Popup>;

export type OmbraCloseProps = ComponentPropsWithRef<typeof Dialog.Close>;

export type OmbraTitleProps = ComponentPropsWithRef<typeof Dialog.Title>;

function classesFor<State>(
  defaults: string,
  className: string | ((state: State) => string | undefined) | undefined,
) {
  return (state: State) => {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- Base UI's public className contract is a string or state callback.
    const custom = typeof className === "function" ? className(state) : className;

    return cn(defaults, custom);
  };
}

type Viewer = ReturnType<typeof useOmbraViewer>;

/** The morph driver's props for the backdrop and content, from the portal that runs it. */
const ViewerContext = createContext<Viewer | null>(null);

function ShellPortal({ className, warmUp: _warmUp, ...props }: OmbraPortalProps) {
  return (
    <Dialog.Portal data-slot="ombra-portal" {...props} className={classesFor("", className)} />
  );
}

/**
 * The warm-up before the first open (MAR-599). A first open ran every part's code for the
 * first time, and compiling it held the tap's frame for most of its length. So once the page
 * has hydrated, the first viewer on it whose portal asks for `warmUp` renders its parts once,
 * at transition priority, into a document with no window, which loads no image and lays
 * nothing out. Only parts that touch nothing outside their own tree while they render can
 * take part: a render-time `ReactDOM.preload` or a portal into `document.body` would reach the
 * live page, so it is opt-in, and the recipes, whose parts are known, turn it on. The render never
 * commits: a child that waits forever holds it, so no DOM node, effect or ref of the parts
 * lands, and the warm-up unmounts as soon as the wait shows. The first open then runs code the
 * engine has already compiled. The page needs it once: the code is shared by every viewer.
 */
type WarmUp =
  | { stage: "cold" }
  /** The warm-up's portal is mounting in `container`, the body of a document with no window. */
  | { stage: "portal"; container: HTMLElement }
  /** The parts render inside the portal, held by `hold`, which never settles. */
  | { stage: "rendering"; container: HTMLElement; hold: Promise<never> }
  /** The parts rendered, the viewer opened, or another viewer on the page warmed up. */
  | { stage: "done" };

type WarmUpAction =
  | { type: "page-hydrated"; container: HTMLElement }
  | { type: "warm-up-portal-mounted"; hold: Promise<never> }
  | { type: "warm-up-rendered" }
  | { type: "viewer-shown" };

const COLD: WarmUp = { stage: "cold" };

const DONE: WarmUp = { stage: "done" };

function warmUpReducer(state: WarmUp, action: WarmUpAction): WarmUp {
  switch (action.type) {
    case "page-hydrated":
      return state.stage === "cold" ? { stage: "portal", container: action.container } : state;
    case "warm-up-portal-mounted":
      return state.stage === "portal"
        ? { stage: "rendering", container: state.container, hold: action.hold }
        : state;
    case "warm-up-rendered":
    case "viewer-shown":
      return DONE;
  }
}

/** One warm-up per page. A viewer that finds it taken never starts its own. */
let pageWarmUpTaken = false;

/** Suspends on a promise that never settles, so the render around it never commits. */
function HoldCommit({ hold }: { hold: Promise<never> }): null {
  use(hold);

  return null;
}

function OnMount({ run }: { run: () => void }) {
  useEffect(run, [run]);

  return null;
}

/** Runs the morphs, the pull to dismiss and zoom for the parts inside the portal. */
function ViewerPortal({ children, warmUp = false, ...props }: OmbraPortalProps) {
  const viewer = useOmbraViewer();
  const closed = useOmbraRoot().state.phase === "closed";
  const [warming, sendWarmUp] = useReducerWithBailout(warmUpReducer, COLD);

  useEffect(() => {
    if (!closed) {
      sendWarmUp({ type: "viewer-shown" });

      return;
    }

    // Under StrictMode the effect runs twice: the second run finds the claim and leaves the
    // warm-up the first one started.
    if (!warmUp || pageWarmUpTaken) return;

    pageWarmUpTaken = true;
    sendWarmUp({
      type: "page-hydrated",
      container: document.implementation.createHTMLDocument("").body,
    });
  }, [closed, warmUp, sendWarmUp]);

  // The parts wait for the portal's node, and render at transition priority, so the warm-up
  // yields to input and never holds a frame. A promise per warm-up: a shared one would keep
  // every warm-up's held tree reachable after it unmounts.
  const startRendering = useCallback(() => {
    startTransition(() => {
      sendWarmUp({ type: "warm-up-portal-mounted", hold: new Promise<never>(() => undefined) });
    });
  }, [sendWarmUp]);

  const finish = useCallback(() => {
    startTransition(() => {
      sendWarmUp({ type: "warm-up-rendered" });
    });
  }, [sendWarmUp]);

  return (
    <ViewerContext.Provider value={viewer}>
      <ShellPortal {...props}>{children}</ShellPortal>
      {closed && (warming.stage === "portal" || warming.stage === "rendering") && (
        // Only the parts: the caller's ref and props belong to the real portal.
        <ShellPortal keepMounted container={warming.container}>
          <OnMount run={startRendering} />
          {warming.stage === "rendering" && (
            <Suspense fallback={<OnMount run={finish} />}>
              {children}
              <HoldCommit hold={warming.hold} />
            </Suspense>
          )}
        </ShellPortal>
      )}
    </ViewerContext.Provider>
  );
}

/**
 * The Base UI portal, including its container and keepMounted options. Inside an
 * `OmbraRoot` it also runs the viewer: one portal per root.
 */
export function OmbraPortal(props: OmbraPortalProps) {
  const root = useOptionalOmbraRoot();

  return root ? <ViewerPortal {...props} /> : <ShellPortal {...props} />;
}

/**
 * The viewer's surface. It renders inside another dialog too, such as a sheet the triggers
 * live in, where Base UI would otherwise leave a nested dialog's backdrop out (MAR-391).
 */
export function OmbraBackdrop({
  ref,
  className,
  forceRender = true,
  ...props
}: OmbraBackdropProps) {
  const viewer = useContext(ViewerContext);

  return useRender({
    ref: [viewer?.backdropProps.ref ?? null, ref ?? null],
    render: (
      <Dialog.Backdrop
        data-slot="ombra-backdrop"
        {...props}
        forceRender={forceRender}
        className={classesFor(
          cn(
            VIEWER_THEME,
            PULL_VAR,
            PRINT_HIDDEN,
            "fixed inset-0 z-50 touch-pan-x touch-pan-y bg-(--ombra-surface)",
            viewer?.backdropProps.className,
          ),
          className,
        )}
      />
    ),
  });
}

/**
 * A full-viewport shell. Consumers own its header, media, controls and labels. It publishes
 * `--ombra-pull` and `--ombra-zoom` for its descendants' styles; the backdrop has
 * `--ombra-pull` too.
 */
export function OmbraContent({
  ref,
  className,
  initialFocus,
  finalFocus,
  onKeyDown,
  ...props
}: OmbraContentProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const viewer = useContext(ViewerContext);
  const driven: Partial<Viewer["contentProps"]> = viewer?.contentProps ?? {};

  const {
    ref: viewerRef = null,
    className: viewerClassName,
    finalFocus: viewerFocus,
    onKeyDown: viewerKeyDown,
    ...viewerProps
  } = driven;

  // The caller's handler runs first: preventing a key replaces the viewer's shortcut.
  function keyDown(event: Parameters<NonNullable<OmbraContentProps["onKeyDown"]>>[0]) {
    onKeyDown?.(event);
    viewerKeyDown?.(event);
  }

  function focusClose() {
    const content = contentRef.current;
    const close = content?.querySelector<HTMLElement>("[data-slot=ombra-close]:not(:disabled)");

    // Base UI's default focus used to scroll the page to the portal at its end.
    (close ?? content)?.focus({ preventScroll: true });

    return false;
  }

  // useRender merges the local and caller refs, including React 19 ref cleanups.
  // Dialog.Popup still owns render composition, its state, and native handlers.
  return useRender({
    ref: [contentRef, viewerRef, ref ?? null],
    render: (
      <Dialog.Popup
        data-slot="ombra-content"
        {...viewerProps}
        {...props}
        onKeyDown={keyDown}
        initialFocus={initialFocus === undefined ? focusClose : initialFocus}
        finalFocus={finalFocus === undefined ? viewerFocus : finalFocus}
        className={classesFor(
          cn(
            VIEWER_THEME,
            PULL_VAR,
            ZOOM_VAR,
            PRINT_HIDDEN,
            // Descendants may narrow pan-x pan-y for their own gesture handling.
            "fixed inset-0 z-50 flex h-dvh w-full touch-pan-x touch-pan-y flex-col overflow-hidden bg-transparent pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-(--ombra-ink) outline-none",
            viewerClassName,
          ),
          className,
        )}
      />
    ),
  });
}

export type OmbraChromeProps = useRender.ComponentProps<"div">;

/**
 * A region of controls a tap on the photo hides, and a second tap shows. While it is
 * hidden it stays in the tab order: focus inside it shows it again. The hiding rules
 * ship in the registry item's CSS, and they fade the region without changing its box,
 * so the photo does not move.
 */
export function OmbraChrome({ ref, className, render, ...props }: OmbraChromeProps) {
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    props: {
      "data-slot": "ombra-chrome",
      ...props,
      className,
    },
  });
}

/** Supply visible text or aria-label in the consumer's language. */
export function OmbraClose({ className, ...props }: OmbraCloseProps) {
  return (
    <Dialog.Close
      data-slot="ombra-close"
      {...props}
      className={classesFor(ACTION_CLASSES, className)}
    />
  );
}

/**
 * The dialog's name: the popup's `aria-labelledby` points at it. A heading by default.
 * Add `sr-only` to name the dialog without showing the text.
 */
export function OmbraTitle(props: OmbraTitleProps) {
  return <Dialog.Title data-slot="ombra-title" {...props} />;
}

// From Ombra 0.2.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
