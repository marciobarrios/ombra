// Which slides keep their content mounted. Every slide box stays in the track, so its scroll
// extent and snap points never change; only the media inside slides far from view unmounts.

/**
 * Whether the slide at `position` mounts its content: it lies within `reach` of an anchor,
 * the active item, the centred slide, or a navigation's destination. A negative position or
 * anchor is unknown. A slide with no known position, or a track with no known anchor, mounts,
 * as every slide did before windowing.
 */
export function inSlideWindow(
  position: number,
  anchors: readonly number[],
  reach: number,
): boolean {
  if (position < 0) return true;

  let anchored = false;

  for (const anchor of anchors) {
    if (anchor < 0) continue;

    anchored = true;

    if (Math.abs(position - anchor) <= reach) return true;
  }

  return !anchored;
}
