/**
 * The glide after a pan of a zoomed photo is let go (MAR-226): the photo carries on at the
 * release velocity, slows down and stops, never past its edge. Pure maths, so `useZoom` only
 * turns the frames into an animation.
 */

export type GlidePoint = { x: number; y: number };

/** A pointer position at a time in milliseconds, as a drag records it. */
export type PanSample = { x: number; y: number; t: number };

/** How fast the glide slows: its speed falls by a factor of e every 1 / GLIDE_FRICTION s. */
export const GLIDE_FRICTION = 3;

/** A release slower than this many pixels per second does not glide. */
export const GLIDE_MIN_SPEED = 100;

/** A faster release glides as if it were this fast, in pixels per second. */
export const GLIDE_MAX_SPEED = 6000;

/** The release velocity is measured over this last part of the drag. */
export const RELEASE_WINDOW_MS = 100;

// The glide ends once less than this many pixels are left to travel on every axis.
const REST_DISTANCE = 0.5;
const FRAME_MS = 1000 / 60;

/**
 * The drag's velocity in pixels per second, over its last `RELEASE_WINDOW_MS`. The release
 * belongs in the samples, so a finger that stopped before lifting has no velocity.
 */
export function releaseVelocity(samples: readonly PanSample[]): GlidePoint {
  const newest = samples[samples.length - 1];

  if (!newest) return { x: 0, y: 0 };

  const oldest = samples.find((sample) => newest.t - sample.t <= RELEASE_WINDOW_MS);

  if (!oldest || newest.t <= oldest.t) return { x: 0, y: 0 };

  const seconds = (newest.t - oldest.t) / 1000;

  return { x: (newest.x - oldest.x) / seconds, y: (newest.y - oldest.y) / seconds };
}

export type Glide = {
  /** Milliseconds from the release to rest. */
  duration: number;
  /** Positions evenly spaced over the duration, from the release to where the photo rests. */
  frames: GlidePoint[];
};

/** How long one axis moves: until it reaches its edge or has almost nothing left to travel. */
function axisDuration(from: number, velocity: number, bound: number): number {
  const reach = Math.abs(velocity) / GLIDE_FRICTION;
  const room = velocity > 0 ? bound - from : from + bound;

  if (room <= REST_DISTANCE || reach <= REST_DISTANCE) return 0;

  // Reaches the edge: p(t) = from + reach * (1 - e^(-kt)) meets it.
  if (reach > room) return -Math.log(1 - room / reach) / GLIDE_FRICTION;

  return Math.log(reach / REST_DISTANCE) / GLIDE_FRICTION;
}

function axisAt(from: number, velocity: number, bound: number, seconds: number): number {
  const at = from + (velocity / GLIDE_FRICTION) * (1 - Math.exp(-GLIDE_FRICTION * seconds));

  // The curve meets the edge only to within floating point, so close enough is on it.
  if (at >= bound - 1e-6) return bound;

  if (at <= -bound + 1e-6) return -bound;

  return at;
}

/**
 * The glide from the photo's offset `from`, released at `velocity` (pixels per second), inside
 * `bounds` (the largest offset on each axis before an edge shows). Null when the release is too
 * slow or there is no room to move.
 */
export function panGlide(from: GlidePoint, velocity: GlidePoint, bounds: GlidePoint): Glide | null {
  const speed = Math.hypot(velocity.x, velocity.y);

  if (!(speed >= GLIDE_MIN_SPEED)) return null;

  const factor = Math.min(1, GLIDE_MAX_SPEED / speed);
  const vx = velocity.x * factor;
  const vy = velocity.y * factor;
  const seconds = Math.max(axisDuration(from.x, vx, bounds.x), axisDuration(from.y, vy, bounds.y));

  if (seconds <= 0) return null;

  const duration = seconds * 1000;
  const count = Math.max(2, Math.ceil(duration / FRAME_MS) + 1);
  const frames: GlidePoint[] = [];

  for (let index = 0; index < count; index += 1) {
    const at = (seconds * index) / (count - 1);

    frames.push({
      x: index === 0 ? from.x : axisAt(from.x, vx, bounds.x, at),
      y: index === 0 ? from.y : axisAt(from.y, vy, bounds.y, at),
    });
  }

  return { duration, frames };
}

// From Ombra 0.1.0, item @ombra/ombra-zoom. Upgrade guide: https://www.useombra.dev/docs/upgrading
