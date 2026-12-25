import { clipInset, cropShift, matrixAngle, placement } from "./geometry";
import type { Box, Crop, FlipPose, MorphEngine } from "./types";

export const MORPH_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

export const VIEW_TRANSITION_NAME = "ombra-shared";

// Set on the root while a view transition runs, so the registry item's CSS can clear every other
// name. That CSS also times the view transition's pseudo-elements: keep its `ombra-shared`,
// `data-ombra-morph` and easing in step with these constants.
export const MORPHING_ATTRIBUTE = "data-ombra-morph";

export type Flight = {
  /** The clip box: `transform` places and crops the photo, `overflow: hidden` clips it. */
  element: HTMLDivElement;
  image: HTMLImageElement;
  /** A video's frame over the image, fading into it. Null unless `coverWithFrame` added one. */
  cover: HTMLCanvasElement | null;
  /** The clip box's animation. The image's runs beside it on the same timing. */
  animation: Animation | null;
  /**
   * The flight as `transform` and `clip-path` keyframes, for a hand-off onto the real photo.
   * Built only when one happens, so a morph's first frame does not sample the path twice.
   */
  keyframes: () => Keyframe[];
  home: Box;
  destroy: () => void;
  hold: () => FlipPose;
  finish: () => void;
  play: (from: FlipPose, to: FlipPose, timing: KeyframeAnimationOptions) => Animation;
  /**
   * Draws `video`'s current frame over the image and fades it out over `duration` ms, so a
   * close dissolves the playing frame into the poster. Call it before `play`. Returns false
   * when the video has no frame to draw.
   */
  coverWithFrame: (video: HTMLVideoElement, duration: number) => boolean;
};

/**
 * A pose as numbers: how far the visible box's centre moves from the home box's centre, the
 * turn in degrees, the uniform scale, and the crop as a share of each side. The turn sits
 * between the translate and the scale, so the crop and the corners stay in the photo's own
 * frame. An off-centre crop (MAR-598) puts the visible centre off the photo's, so reading a
 * pose's translate needs the home box's size.
 */
type PoseParts = {
  x: number;
  y: number;
  angle: number;
  scale: number;
  crop: Crop;
};

type Size = Pick<Box, "width" | "height">;

// The photo's corner radius on screen, at rest and on the thumbnail alike.
const FLIGHT_RADIUS = 6;

// Keyframes sampled along the path. The clip box and the image scale in opposite
// directions, and two linear interpolations only cancel out at the samples.
const FLIGHT_SAMPLES = 16;

export function readPose(element: HTMLElement): FlipPose {
  const style = getComputedStyle(element);
  const transform = style.transform === "none" ? "translate(0px, 0px) scale(1)" : style.transform;

  return {
    transform,
    clipPath: style.clipPath || "inset(0% 0% 0% 0%)",
  };
}

/** An `inset()`'s one to four percentages, as CSS's shorthand spreads them over the sides. */
function insetCrop(clipPath: string): Crop {
  const sides = [...clipPath.replace(/round.*/, "").matchAll(/(-?[\d.]+(?:e[+-]?\d+)?)%/gi)].map(
    (match) => Number(match[1]) / 100,
  );

  const [top = 0, right = top, bottom = top, left = right] = sides;

  return { top, right, bottom, left };
}

function partsOf(pose: FlipPose, home: Size): PoseParts {
  const matrix = new DOMMatrixReadOnly(pose.transform);
  const crop = insetCrop(pose.clipPath);
  const angle = matrixAngle(matrix);
  const scale = Math.hypot(matrix.a, matrix.b);
  const shift = cropShift(crop, home, angle, scale);

  return { x: matrix.e + shift.x, y: matrix.f + shift.y, angle, scale, crop };
}

function poseOf(parts: PoseParts, home: Size): FlipPose {
  const scale = Math.abs(parts.scale) > 0.0001 ? parts.scale : 1;
  const shift = cropShift(parts.crop, home, parts.angle, scale);

  return {
    transform: placement(parts.x - shift.x, parts.y - shift.y, parts.angle, scale),
    clipPath: clipInset(parts.crop, FLIGHT_RADIUS / scale),
  };
}

/**
 * A pose partway along the path. The visible box moves and resizes in a straight line,
 * as a view transition's group does, so both engines put the photo on the same pixels
 * at the same progress. Interpolating the crop instead would bow the box inwards.
 */
function between(from: PoseParts, to: PoseParts, progress: number): PoseParts {
  const lerp = (a: number, b: number) => a + (b - a) * progress;
  const scale = lerp(from.scale, to.scale);

  // The visible size moves in a straight line, and the difference between the two sides' cuts
  // moves from one end's to the other's, so an off-centre crop at either end lands exactly.
  const axis = (start: [number, number], end: [number, number]): [number, number] => {
    const startHidden = start[0] + start[1];
    const endHidden = end[0] + end[1];
    const visible = lerp(from.scale * (1 - startHidden), to.scale * (1 - endHidden));

    const hidden =
      Math.abs(scale) < 0.0001
        ? lerp(startHidden, endHidden)
        : Math.min(1 - MIN_VISIBLE, Math.max(0, 1 - visible / scale));

    const shift = lerp(start[0] - start[1], end[0] - end[1]);

    return [(hidden + shift) / 2, (hidden - shift) / 2];
  };

  const [left, right] = axis([from.crop.left, from.crop.right], [to.crop.left, to.crop.right]);
  const [top, bottom] = axis([from.crop.top, from.crop.bottom], [to.crop.top, to.crop.bottom]);

  return {
    x: lerp(from.x, to.x),
    y: lerp(from.y, to.y),
    angle: lerp(from.angle, to.angle),
    scale,
    crop: { top, right, bottom, left },
  };
}

/**
 * The path from one pose to another as `transform` and `clip-path` keyframes, for the
 * real photo when it takes over from a clone or a view transition. Sampled, because
 * a two-frame `inset()` would follow the crop and leave the clone's path.
 */
export function flightKeyframes(fromPose: FlipPose, toPose: FlipPose, home: Size): Keyframe[] {
  const from = partsOf(fromPose, home);
  const to = partsOf(toPose, home);
  const frames: Keyframe[] = [];

  for (let sample = 0; sample <= FLIGHT_SAMPLES; sample += 1) {
    const offset = sample / FLIGHT_SAMPLES;
    const pose = poseOf(between(from, to, offset), home);

    frames.push({ offset, transform: pose.transform, clipPath: pose.clipPath });
  }

  return frames;
}

// The least share of an axis a crop leaves, so the counter-scale stays finite.
const MIN_VISIBLE = 0.01;

/** The visible share of each axis. */
function visibleShares(crop: Crop) {
  return {
    width: Math.max(MIN_VISIBLE, 1 - crop.left - crop.right),
    height: Math.max(MIN_VISIBLE, 1 - crop.top - crop.bottom),
  };
}

function clipTransform(parts: PoseParts): string {
  const visible = visibleShares(parts.crop);

  return placement(
    parts.x,
    parts.y,
    parts.angle,
    `${parts.scale * visible.width}, ${parts.scale * visible.height}`,
  );
}

/**
 * The image inside the clip box, scaled up so the visible share fills it, and moved so an
 * off-centre crop's visible part sits in the middle.
 */
function imageTransform(parts: PoseParts, home: Size): string {
  const visible = visibleShares(parts.crop);
  const offset = cropShift(parts.crop, home);

  return `translate(${-offset.x / visible.width}px, ${-offset.y / visible.height}px) scale(${
    1 / visible.width
  }, ${1 / visible.height})`;
}

/**
 * The clip box's corners in its own space. Its scale is not uniform, so a fixed radius
 * would shrink and stretch towards a thumbnail and then jump to the thumbnail's 6px
 * when the clone is removed. Dividing by each axis keeps 6px on screen all the way.
 */
function clipRadius(parts: PoseParts): string {
  const visible = visibleShares(parts.crop);
  const width = Math.abs(parts.scale * visible.width) || 1;
  const height = Math.abs(parts.scale * visible.height) || 1;

  return `${FLIGHT_RADIUS / width}px / ${FLIGHT_RADIUS / height}px`;
}

function placeFlight(
  flight: Pick<Flight, "element" | "image" | "cover" | "home">,
  parts: PoseParts,
) {
  flight.element.style.transform = clipTransform(parts);
  flight.element.style.borderRadius = clipRadius(parts);
  flight.image.style.transform = imageTransform(parts, flight.home);

  if (flight.cover) flight.cover.style.transform = imageTransform(parts, flight.home);
}

/** One axis's crop from the image's scale and shift: the hidden share, split by the shift. */
function cropFromImage(scale: number, shift: number, size: number): [number, number] {
  const visible = scale > 0 ? 1 / scale : 1;
  const hidden = 1 - visible;
  // The shift is the visible centre's offset, `size * (before - after) / 2`, over `visible`.
  const difference = size > 0 ? (-2 * shift * visible) / size : 0;

  return [(hidden + difference) / 2, (hidden - difference) / 2];
}

/** The pose on screen now, read back from the clip box and the image. */
function livePose(flight: Pick<Flight, "element" | "image" | "home">): FlipPose {
  const clip = computedMatrix(getComputedStyle(flight.element));
  const image = computedMatrix(getComputedStyle(flight.image));
  const [left, right] = cropFromImage(image.a, image.e, flight.home.width);
  const [top, bottom] = cropFromImage(image.d, image.f, flight.home.height);
  const width = image.a > 0 ? 1 / image.a : 1;

  return poseOf(
    {
      x: clip.e,
      y: clip.f,
      angle: matrixAngle(clip),
      scale: Math.hypot(clip.a, clip.b) / width,
      crop: { top, right, bottom, left },
    },
    flight.home,
  );
}

/**
 * The FLIP clone. WebKit runs a `clip-path` animation on the main thread, and with it
 * the `transform` in the same effect, so a busy main thread stalled the whole flight in
 * Low Power Mode (MAR-96). The crop is a clip box instead: both elements animate only
 * `transform`, which the compositor runs.
 */
export function mountFlight(home: Box, pose: FlipPose, src: string): Flight {
  const element = document.createElement("div");
  const image = document.createElement("img");

  element.setAttribute("aria-hidden", "true");
  element.dataset.slot = "ombra-flight";
  // A print prints the page, as the viewer does, not a copy stuck mid-flight.
  element.className = "print:hidden";
  Object.assign(element.style, {
    position: "fixed",
    left: `${home.x}px`,
    top: `${home.y}px`,
    width: `${home.width}px`,
    height: `${home.height}px`,
    margin: "0",
    overflow: "hidden",
    transformOrigin: "center center",
    zIndex: "80",
    pointerEvents: "none",
    willChange: "transform",
  });

  image.alt = "";
  // The source is one the page already shows, so its bitmap is ready: ask for it
  // on the first frame instead of a blank box while it decodes again.
  image.decoding = "sync";
  image.src = src;
  image.draggable = false;
  Object.assign(image.style, {
    display: "block",
    width: "100%",
    height: "100%",
    maxWidth: "none",
    objectFit: "fill",
    transformOrigin: "center center",
    willChange: "transform",
  });

  element.append(image);

  let imageAnimation: Animation | null = null;
  // The corners run in an effect of their own. Border radius cannot run on the
  // compositor, and in WebKit it would take the transform in the same effect to the
  // main thread with it (MAR-96). On its own, a stalled main thread only delays the
  // corners, never the flight.
  let cornerAnimation: Animation | null = null;
  // The cover counter-scales with the image, and fades on an effect of its own.
  let coverAnimation: Animation | null = null;
  let coverFade: Animation | null = null;

  const flight: Flight = {
    element,
    image,
    cover: null,
    animation: null,
    keyframes: () => [],
    home,
    destroy() {
      flight.animation?.cancel();
      imageAnimation?.cancel();
      cornerAnimation?.cancel();
      coverAnimation?.cancel();
      coverFade?.cancel();
      element.remove();
    },
    hold() {
      const poseNow = livePose(flight);

      flight.animation?.cancel();
      imageAnimation?.cancel();
      cornerAnimation?.cancel();
      coverAnimation?.cancel();
      flight.animation = null;
      imageAnimation = null;
      cornerAnimation = null;
      coverAnimation = null;
      placeFlight(flight, partsOf(poseNow, flight.home));

      return poseNow;
    },
    finish() {
      imageAnimation?.finish();
      cornerAnimation?.finish();
      coverAnimation?.finish();
      coverFade?.finish();
      flight.animation?.finish();
    },
    coverWithFrame(video, duration) {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      if (!context || canvas.width === 0 || canvas.height === 0 || video.readyState < 2) {
        return false;
      }

      // A cross-origin frame taints the canvas, which only stops reading its pixels back.
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.setAttribute("aria-hidden", "true");
      Object.assign(canvas.style, {
        position: "absolute",
        inset: "0",
        display: "block",
        width: "100%",
        height: "100%",
        // The video shows its frame contained in the media box, so the cover does too.
        objectFit: "contain",
        transformOrigin: "center center",
        transform: image.style.transform,
        willChange: "transform, opacity",
      });
      element.append(canvas);
      flight.cover = canvas;
      coverFade = canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: Math.max(0, duration),
        easing: "ease-out",
        fill: "forwards",
      });

      return true;
    },
    play(fromPose, toPose, timing) {
      const from = partsOf(fromPose, flight.home);
      const to = partsOf(toPose, flight.home);

      flight.animation?.cancel();
      imageAnimation?.cancel();
      cornerAnimation?.cancel();
      coverAnimation?.cancel();

      const clipFrames: Keyframe[] = [];
      const imageFrames: Keyframe[] = [];
      const cornerFrames: Keyframe[] = [];

      for (let sample = 0; sample <= FLIGHT_SAMPLES; sample += 1) {
        const offset = sample / FLIGHT_SAMPLES;
        const parts = between(from, to, offset);

        clipFrames.push({ offset, transform: clipTransform(parts) });
        imageFrames.push({ offset, transform: imageTransform(parts, flight.home) });
        cornerFrames.push({ offset, borderRadius: clipRadius(parts) });
      }

      // Started in the same task, so all of them share a start time and stay in step.
      imageAnimation = image.animate(imageFrames, timing);
      coverAnimation = flight.cover?.animate(imageFrames, timing) ?? null;
      cornerAnimation = element.animate(cornerFrames, timing);
      flight.animation = element.animate(clipFrames, timing);

      return flight.animation;
    },
  };

  placeFlight(flight, partsOf(pose, home));
  document.body.append(element);

  return flight;
}

/** Moves a flight onto a new home box without moving it on screen. */
export function rebaseFlight(flight: Flight, home: Box): FlipPose {
  const pose = flight.hold();
  const previous = flight.home;

  if (
    Math.abs(previous.x - home.x) < 0.5 &&
    Math.abs(previous.y - home.y) < 0.5 &&
    Math.abs(previous.width - home.width) < 0.5 &&
    Math.abs(previous.height - home.height) < 0.5
  ) {
    return pose;
  }

  const parts = partsOf(pose, previous);
  const ratio = previous.width / home.width;

  const next: PoseParts = {
    ...parts,
    x: previous.x + previous.width / 2 + parts.x - (home.x + home.width / 2),
    y: previous.y + previous.height / 2 + parts.y - (home.y + home.height / 2),
    scale: parts.scale * ratio,
  };

  const { style } = flight.element;

  style.left = `${home.x}px`;
  style.top = `${home.y}px`;
  style.width = `${home.width}px`;
  style.height = `${home.height}px`;
  flight.home = home;
  placeFlight(flight, next);

  return poseOf(next, home);
}

/** A computed `transform` as a matrix, with "none" as the identity. */
function computedMatrix(style: CSSStyleDeclaration): DOMMatrixReadOnly {
  return new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform);
}

/**
 * Where a matrix puts `box`, transformed about its centre: moved by the translate, sized by
 * each axis's scale, and turned. A 2D matrix with no skew, as every pose here is.
 */
function transformedBox(box: Box, matrix: DOMMatrixReadOnly): Box {
  const width = box.width * Math.hypot(matrix.a, matrix.b);
  const height = box.height * Math.hypot(matrix.c, matrix.d);

  return {
    x: box.x + (box.width - width) / 2 + matrix.e,
    y: box.y + (box.height - height) / 2 + matrix.f,
    width,
    height,
    angle: matrixAngle(matrix),
  };
}

/**
 * The on-screen box of a flight: the clip box is exactly the visible photo. Read from its
 * transform rather than its bounding rect, which a turn would make larger than the photo.
 */
export function flightVisibleBox(flight: Flight): Box {
  return transformedBox(flight.home, computedMatrix(getComputedStyle(flight.element)));
}

/** Milliseconds left on a flight's animation, or 0 if it is not running. */
export function flightRemaining(flight: Flight): number {
  const effect = flight.animation?.effect;

  if (!effect) return 0;

  const { endTime, localTime } = effect.getComputedTiming();

  return Math.max(0, Number(endTime) - Number(localTime ?? 0));
}

/**
 * Calls `changed` once per frame after the viewport resizes or anything outside
 * `ignore` scrolls: an address bar collapsing, a page scrolled under the viewer.
 * Returns a stop.
 */
export function watchLayoutShift(ignore: Element | null, changed: () => void): () => void {
  let frame = 0;

  const schedule = (event: Event) => {
    if (ignore && event.target instanceof Node && ignore.contains(event.target)) return;

    if (frame) return;

    frame = requestAnimationFrame(() => {
      frame = 0;
      changed();
    });
  };

  const viewport = window.visualViewport;
  const options = { capture: true, passive: true };

  window.addEventListener("resize", schedule);
  document.addEventListener("scroll", schedule, options);
  viewport?.addEventListener("resize", schedule);
  viewport?.addEventListener("scroll", schedule);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", schedule);
    document.removeEventListener("scroll", schedule, options);
    viewport?.removeEventListener("resize", schedule);
    viewport?.removeEventListener("scroll", schedule);
  };
}

/**
 * Resolves once `image` can paint without a blank frame, or after `limit` ms so a
 * slow network never holds the morph. A decode error resolves too.
 */
export function whenDecoded(image: HTMLElement, limit: number): Promise<void> {
  // Custom thumbnail media, such as a background image, has nothing to decode.
  if (!(image instanceof HTMLImageElement)) return Promise.resolve();

  const decoded = image.decode().then(
    () => undefined,
    () => undefined,
  );

  return Promise.race([
    decoded,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, limit);
    }),
  ]);
}

/** Fades a flight out where it is, then removes it. */
export function retireFlight(flight: Flight, duration: number): void {
  flight.hold();

  if (duration <= 0) {
    flight.destroy();

    return;
  }

  const animation = flight.element.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration,
    easing: "ease-out",
    fill: "forwards",
  });

  void animation.finished.then(flight.destroy, flight.destroy);
}

export function playFlight(
  flight: Flight,
  from: FlipPose,
  to: FlipPose,
  duration: number,
  easing: string = MORPH_EASING,
): Promise<boolean> {
  flight.element.dataset.easing = easing;
  const { home } = flight;

  flight.keyframes = () => flightKeyframes(from, to, home);

  if (duration <= 0) {
    flight.hold();
    placeFlight(flight, partsOf(to, flight.home));

    return Promise.resolve(true);
  }

  const animation = flight.play(from, to, { duration, easing, fill: "forwards" });

  return animation.finished.then(
    () => true,
    () => false,
  );
}

/** Runs the rest of a flight on the real photo, from the same moment and on the same curve. */
export function continueFlight(flight: Flight, target: Element): Animation | null {
  const source = flight.animation;
  const effect = source?.effect;

  if (!source || !(effect instanceof KeyframeEffect)) return null;

  const copy = target.animate(flight.keyframes(), { ...effect.getTiming(), fill: "none" });

  copy.currentTime = source.currentTime;

  return copy;
}

/** Runs the rest of an animation on another element, from the same moment and on the same curve. */
export function continueAnimation(source: Animation, target: Element): Animation | null {
  const effect = source.effect;

  if (!(effect instanceof KeyframeEffect)) return null;

  const copy = target.animate(effect.getKeyframes(), { ...effect.getTiming(), fill: "none" });

  copy.currentTime = source.currentTime;

  return copy;
}

export function supportsViewTransitions(): boolean {
  if (typeof document === "undefined" || !("startViewTransition" in document)) return false;

  return document.startViewTransition instanceof Function;
}

/**
 * The engine that actually runs. Reduced motion is always a fade, and a browser without
 * View Transitions falls back to FLIP. Callers can still pick FLIP or a fade for a
 * single morph, such as when a clone is already in the air.
 */
export function resolveMorphEngine(requested: MorphEngine, reduced: boolean): MorphEngine {
  if (reduced) return "fade";

  if (requested === "vt" && !supportsViewTransitions()) return "flip";

  return requested;
}

/** Gives an element the shared name, over any rule that clears names during a morph. */
export function nameSharedElement(element: HTMLElement | null | undefined): void {
  element?.style.setProperty("view-transition-name", VIEW_TRANSITION_NAME, "important");
}

export function unnameSharedElement(element: HTMLElement | null | undefined): void {
  element?.style.removeProperty("view-transition-name");
}

/**
 * The live box of the shared image, or null before the pseudo-elements exist.
 * A running view transition has no element to measure, but the group's computed
 * size and transform are the frame on screen.
 */
export function readViewTransitionBox(): Box | null {
  const style = getComputedStyle(
    document.documentElement,
    `::view-transition-group(${VIEW_TRANSITION_NAME})`,
  );

  const width = Number.parseFloat(style.width);
  const height = Number.parseFloat(style.height);

  if (!(width > 0) || !(height > 0)) return null;

  // The group's box sits at the root's top left and turns and scales about its centre.
  return transformedBox({ x: 0, y: 0, width, height }, computedMatrix(style));
}

/** Whether the view transition's crossfades have nothing visible left to do. */
export function viewTransitionFaded(limit: number): boolean {
  const root = document.documentElement;
  const opacity = (pseudo: string) => Number(getComputedStyle(root, pseudo).opacity);

  return (
    opacity("::view-transition-old(root)") < limit &&
    opacity(`::view-transition-old(${VIEW_TRANSITION_NAME})`) < limit &&
    opacity(`::view-transition-new(${VIEW_TRANSITION_NAME})`) > 1 - limit
  );
}

/** Checks every frame, calls `done` once when `settled` first holds, and returns a stop. */
export function watchSettled(settled: () => boolean, done: () => void): () => void {
  let frame = requestAnimationFrame(function tick() {
    if (settled()) {
      done();

      return;
    }

    frame = requestAnimationFrame(tick);
  });

  return () => {
    cancelAnimationFrame(frame);
  };
}

/** Milliseconds left on the shared image's group animation, or 0 if it is not running. */
export function viewTransitionRemaining(): number {
  const pseudo = `::view-transition-group(${VIEW_TRANSITION_NAME})`;

  for (const animation of document.getAnimations()) {
    const effect = animation.effect;

    if (!(effect instanceof KeyframeEffect) || effect.pseudoElement !== pseudo) continue;

    const { endTime, localTime } = effect.getComputedTiming();

    return Math.max(0, Number(endTime) - Number(localTime));
  }

  return 0;
}

let runningTransition: ViewTransition | null = null;

// Transitions the viewer ended itself, so their skip says nothing about the browser.
const ownSkips = new WeakSet<ViewTransition>();

/** Ends a view transition on the viewer's behalf, which `onSkipped` does not report. */
export function skipViewTransition(transition: ViewTransition | null | undefined): void {
  if (!transition) return;

  ownSkips.add(transition);
  transition.skipTransition();
}

/**
 * How a framework layer changes its state inside a view transition: the DOM shows the new state
 * when the call returns, as React's `flushSync` does, or when its promise settles, as after
 * Vue's `nextTick` or Svelte's `tick`.
 */
export type DomUpdate = () => void | Promise<void>;

/**
 * Runs `after` once the update shows in the DOM, so it can measure and name the new elements.
 * A synchronous update stays synchronous.
 */
export function afterUpdate(update: DomUpdate, after: () => void): void | Promise<void> {
  const pending = update();

  // Not `instanceof Promise`: a patched or foreign promise would fail it.
  if (pending) return pending.then(after);

  after();
}

/**
 * Starts a view transition with one named group. Other names on the page are cleared
 * until it ends, so nothing else flies. Without the API the update runs on its own.
 * The browser captures the new state once the update's promise settles, when it returns one,
 * so whatever finds and names the new elements belongs in `afterUpdate`.
 * `onSkipped` hears when the browser skips it before it animates, unless the viewer did.
 */
export function runViewTransition(
  update: DomUpdate,
  onSkipped?: () => void,
): ViewTransition | null {
  if (!supportsViewTransitions()) {
    void update();

    return null;
  }

  const root = document.documentElement;

  root.setAttribute(MORPHING_ATTRIBUTE, "");

  // A new transition skips the running one, which is the viewer's own doing.
  if (runningTransition) ownSkips.add(runningTransition);

  const transition = document.startViewTransition(update);

  runningTransition = transition;
  transition.ready.catch(() => {
    if (!ownSkips.has(transition)) onSkipped?.();
  });

  // A transition skipped for a new one settles after the new one starts.
  const release = () => {
    if (runningTransition !== transition) return;

    runningTransition = null;
    root.removeAttribute(MORPHING_ATTRIBUTE);
  };

  void transition.finished.then(release, release);

  return transition;
}

// From Ombra 0.2.0, item @ombra/ombra-morph. Upgrade guide: https://www.useombra.dev/docs/upgrading
