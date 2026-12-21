// Which slides exist in the track. Slides near view keep their content; one more slide on each
// side keeps only its box, so a swipe always has a snap point to land on. Every run of slides
// further away is one spacer of the same length, so the track's scroll extent never changes and a
// gallery of thousands of photos holds a few slide elements (MAR-580).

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
  const known = anchors.filter((anchor) => anchor >= 0);

  return (
    position < 0 ||
    known.length === 0 ||
    known.some((anchor) => Math.abs(position - anchor) <= reach)
  );
}

/**
 * Where a smooth navigation from position `from` to `to` jumps first, so it glides only the
 * last `glide` slides rather than across every slide between, or -1 when it is close enough
 * to glide all the way (MAR-31).
 */
export function glideStart(from: number, to: number, glide: number): number {
  return Math.abs(to - from) > glide ? to - Math.sign(to - from) * glide : -1;
}

/**
 * How the slide at `position` renders, in a track of `count` slides: `"content"` within
 * `contentReach` of an anchor, `"box"` within one slide past `reach`, where it keeps its snap box
 * but drops its content, and otherwise as part of a run of far slides. The first slide of a run
 * renders one spacer as long as the whole run, and the rest render nothing. A `contentReach`
 * below `reach` mounts less content while the boxes, and so the snap points, stay where they are.
 */
export type SlideSpan =
  | { kind: "content" }
  | { kind: "box" }
  | { kind: "none" }
  | { kind: "spacer"; slides: number };

export function slideSpan(
  position: number,
  anchors: readonly number[],
  reach: number,
  count: number,
  contentReach = reach,
): SlideSpan {
  if (inSlideWindow(position, anchors, Math.min(contentReach, reach))) return { kind: "content" };

  if (inSlideWindow(position, anchors, reach + 1)) return { kind: "box" };

  if (position > 0 && !inSlideWindow(position - 1, anchors, reach + 1)) return { kind: "none" };

  // The run ends where the next window starts, or at the end of the track.
  let end = count;

  for (const anchor of anchors) {
    const start = Math.ceil(anchor - reach - 1);

    if (anchor >= 0 && start > position && start < end) end = start;
  }

  return { kind: "spacer", slides: Math.max(1, end - position) };
}

/**
 * The track in runs, in order, for a track that renders slides from positions (MAR-581): each
 * `slides` run is the positions from `start` up to `end`, not included, that `slideSpan` gives a
 * slide element, content or box; each `spacer` run is one spacer for that many far slides. Only
 * the `slides` runs produce slides, so the work follows the window, not the collection. With no
 * known anchor, the window opens on the first slide rather than mounting every slide.
 */
export type SlideRun =
  | { kind: "slides"; start: number; end: number }
  | { kind: "spacer"; start: number; slides: number };

export function slideRuns(anchors: readonly number[], reach: number, count: number): SlideRun[] {
  const known = anchors.filter((anchor) => anchor >= 0);

  const windows = (known.length > 0 ? known : [0])
    .map((anchor) => ({
      start: Math.max(0, Math.ceil(anchor - reach - 1)),
      end: Math.min(count, Math.floor(anchor + reach + 1) + 1),
    }))
    .filter((window) => window.start < window.end)
    .sort((a, b) => a.start - b.start);

  const runs: SlideRun[] = [];
  let at = 0;

  for (const window of windows) {
    const last = runs[runs.length - 1];

    // Overlapping or touching windows are one run of slides.
    if (last?.kind === "slides" && window.start <= last.end) {
      last.end = Math.max(last.end, window.end);
      at = last.end;
      continue;
    }

    if (window.start > at) runs.push({ kind: "spacer", start: at, slides: window.start - at });

    runs.push({ kind: "slides", start: window.start, end: window.end });
    at = window.end;
  }

  if (at < count) runs.push({ kind: "spacer", start: at, slides: count - at });

  return runs;
}

/**
 * The position of the slide in the track's centre, from a slide in view at `from` whose centre is
 * `offset` pixels before the track's, in slide order, with `pitch` pixels from one slide's centre
 * to the next. Far slides have no element to measure, so the centre is counted in pitches.
 */
export function centredPosition(from: number, offset: number, pitch: number, count: number) {
  if (!(pitch > 0)) return from;

  return Math.min(count - 1, Math.max(0, from + Math.round(offset / pitch)));
}

/**
 * How many whole slides a change to the collection moved a slide on screen, from a centre
 * `before` pixels before the track's to one `after` pixels before it, with `pitch` pixels from
 * one slide's centre to the next: positive when it moved right. A collection that grows or
 * shrinks before the slide moves it by whole slides (MAR-582). `scrolled` is how far the track
 * itself scrolled in between, which is the swipe's own movement and not the collection's: a busy
 * main thread can miss more than half a slide of it (MAR-702).
 */
export function slidesMoved(before: number, after: number, pitch: number, scrolled = 0): number {
  if (!(pitch > 0)) return 0;

  return Math.round((before + scrolled - after) / pitch) || 0;
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
