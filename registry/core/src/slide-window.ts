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
 * How many whole slides to scroll, in slide order, to put a slide back where it was on screen once
 * the collection changed around it (MAR-582). Its centre went from `before` pixels before the
 * track's to `after`, with `pitch` pixels from one slide's centre to the next, and its position
 * went up by `added`. Slides added before it moved it by that many, and the rest is the swipe,
 * even past half a slide: WebKit scrolls on while the main thread is busy (MAR-702). Only a track
 * `resting` on a slide can be one the browser already held in place. A track that shrank can stop
 * part of the way, so there the whole slides it moved on screen count.
 */
export function slidesMoved(
  before: number,
  after: number,
  pitch: number,
  added: number,
  resting: boolean,
): number {
  if (!(pitch > 0) || added === 0) return 0;

  const moved = Math.round((before - after) / pitch) || 0;

  if (added < 0) return moved;

  return resting && moved !== added ? 0 : added;
}

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
