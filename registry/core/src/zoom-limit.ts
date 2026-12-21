/** The zoom ceiling when the media's natural or fitted width is unknown. */
export const FALLBACK_ZOOM_CEILING = 4;

/**
 * The largest scale a zoom may reach: the media at its natural width, so a zoom never
 * magnifies past the file's own pixels. A consumer's `hint` replaces that limit. Never below 1,
 * so media that already shows at or above its natural size does not zoom without a hint.
 */
export function zoomCeiling(naturalWidth: number, fittedWidth: number, hint?: number): number {
  if (hint !== undefined && Number.isFinite(hint) && hint > 0) return Math.max(1, hint);

  if (!(naturalWidth > 0) || !(fittedWidth > 0)) return FALLBACK_ZOOM_CEILING;

  return Math.max(1, naturalWidth / fittedWidth);
}

/** Keeps a resting scale between 1 and the ceiling. */
export function clampZoom(scale: number, ceiling: number): number {
  return Math.min(ceiling, Math.max(1, scale));
}

/**
 * Below its fitted size, a pinched photo follows this share of the fingers' change, so it
 * shrinks against resistance and stops at half its fitted size however close the fingers come.
 */
const BELOW_FIT_FOLLOW = 0.5;

/** The smallest a pinch shrinks the photo to: its scale with the fingers together. */
export const SHRINK_FLOOR = 1 - BELOW_FIT_FOLLOW;

/** A pinch released with the photo below this share of its fitted size closes the viewer. */
export const PINCH_CLOSE_SCALE = 0.85;

/** The scale a pinch shows for the fingers' own scale below 1, with resistance. */
export function shrinkZoom(scale: number): number {
  if (scale >= 1) return scale;

  return 1 - (1 - Math.max(0, scale)) * BELOW_FIT_FOLLOW;
}

/** The fingers' scale that `shrinkZoom` shows as this scale, so a caught photo carries on. */
export function unshrinkZoom(scale: number): number {
  if (scale >= 1) return scale;

  return Math.max(0, 1 - (1 - scale) / BELOW_FIT_FOLLOW);
}

/** How far a pinch has shrunk the photo, 0 at its fitted size and 1 at the floor. */
export function shrinkProgress(scale: number): number {
  if (!(scale < 1)) return 0;

  return Math.min(1, (1 - scale) / (1 - SHRINK_FLOOR));
}

/** Whether a pinch released at this scale closes the viewer rather than springing back. */
export function closesOnRelease(scale: number): boolean {
  return scale < PINCH_CLOSE_SCALE;
}

/** Lets a pinch pass the ceiling with resistance, so the spring can bring it back. */
export function resistZoom(scale: number, ceiling: number): number {
  if (scale > ceiling) return ceiling + (scale - ceiling) * 0.28;

  return scale;
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
