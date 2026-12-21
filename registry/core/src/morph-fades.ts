import type { Live } from "./live";
import { MORPH_EASING } from "./morph";

/** The viewer's surfaces that move around the photo: its backdrop, its content and its sheet. */
export type MorphSurfaces = { backdrop: HTMLElement | null; popup: HTMLElement | null };

export type MorphSurface = keyof MorphSurfaces;

/** Fades the backdrop and the content, and holds or releases the sheet a pull dragged. */
export function morphFades(surfaces: MorphSurfaces, settings: Live<{ reduced: boolean }>) {
  let backdropAnimation: Animation | null = null;
  let popupAnimation: Animation | null = null;
  let sheetAnimation: Animation | null = null;

  function sheetElement(): HTMLElement | null {
    const sheet = surfaces.popup?.querySelector("[data-slot=ombra-sheet]");

    if (sheet instanceof HTMLElement) return sheet;

    return null;
  }

  function holdPulledSheet(pull: number) {
    sheetAnimation?.cancel();
    sheetAnimation = null;

    // Reduced motion fades the close. The sheet stays where it rests, with no pull scale.
    if (settings.current.reduced) {
      clearSheetHold();

      return;
    }

    // The pull is signed: negative while the photo is pushed up.
    const amount = Math.abs(pull);

    if (amount <= 0.02) return;

    const sheet = sheetElement();

    if (!sheet) return;

    sheet.style.transform = `translate3d(0, ${pull * 22}dvh, 0) scale(${1 - amount * 0.07})`;
    sheet.style.transformOrigin = "center center";
    sheet.style.borderRadius = `${amount * 24}px`;
  }

  function clearSheetHold() {
    const sheet = sheetElement();

    if (!sheet) return;

    sheet.style.transform = "";
    sheet.style.transformOrigin = "";
    sheet.style.borderRadius = "";
  }

  /**
   * A reversed pull dismissal starts with the sheet still held at the drag pose.
   * Clears the hold so the caller can measure the resting layout, and returns the
   * animation back from that pose for the caller to start once it has.
   */
  function releaseSheetHold(): (duration: number, easing: string) => void {
    const sheet = sheetElement();
    const transform = sheet?.style.transform;
    const borderRadius = sheet?.style.borderRadius;

    clearSheetHold();

    return (duration, easing) => {
      animateSheetFrom(sheet, transform, borderRadius, duration, easing);
    };
  }

  function animateSheetFrom(
    sheet: HTMLElement | null,
    transform: string | undefined,
    borderRadius: string | undefined,
    duration: number,
    easing: string,
  ) {
    if (!sheet || !transform || duration <= 0) return;

    sheetAnimation?.cancel();
    sheetAnimation = sheet.animate(
      [
        { transform, borderRadius },
        { transform: "none", borderRadius: "0px" },
      ],
      { duration, easing },
    );
  }

  function fadeBackdrop(from: number, to: number, duration: number, easing: string = MORPH_EASING) {
    const surface = surfaces.backdrop;

    if (!surface) return;

    backdropAnimation?.cancel();
    backdropAnimation = null;
    // The resting CSS opacity is 1. Cancelling a fade-out drops fill:forwards and
    // the scrim paints at full strength for a frame before the dialog unmounts.
    surface.style.opacity = to === 0 && duration <= 0 ? "0" : "";

    if (duration <= 0) return;

    const animation = surface.animate([{ opacity: from }, { opacity: to }], {
      duration,
      easing,
      fill: "forwards",
    });

    backdropAnimation = animation;

    void animation.finished.then(
      () => {
        if (backdropAnimation !== animation) return;

        surface.style.opacity = to === 0 ? "0" : "";
        animation.cancel();
        backdropAnimation = null;
      },
      () => undefined,
    );
  }

  function fadePopup(
    from: number,
    to: number,
    duration: number,
    done: (() => void) | null,
    easing = "ease-out",
  ) {
    const content = surfaces.popup;

    popupAnimation?.cancel();
    popupAnimation = null;

    if (!content || duration <= 0) {
      if (content) content.style.opacity = done ? "" : String(to);

      done?.();

      return;
    }

    content.style.opacity = "";

    const animation = content.animate([{ opacity: from }, { opacity: to }], {
      duration,
      easing,
      fill: "forwards",
    });

    popupAnimation = animation;

    void animation.finished.then(
      () => {
        if (!done) return;

        content.style.opacity = "";
        done();
      },
      () => undefined,
    );
  }

  return {
    fadeBackdrop,
    fadePopup,
    holdPulledSheet,
    clearSheetHold,
    releaseSheetHold,
    /** Leaves the backdrop at an opacity, with no fade over it. */
    setBackdrop(opacity: string) {
      backdropAnimation?.cancel();
      backdropAnimation = null;

      if (surfaces.backdrop) surfaces.backdrop.style.opacity = opacity;
    },
    /** Jumps both fades to their end. */
    finishFades() {
      backdropAnimation?.finish();
      popupAnimation?.finish();
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
