import type { ChromeVisibility } from "@useombra/core/chrome-tap";
import { keepFocusInDialog } from "@useombra/core/focus-return";
import type { GalleryRoot } from "@useombra/core/gallery-root";
import type { GalleryState } from "@useombra/core/gallery-state";
import type { Live } from "@useombra/core/live";
import { announcementFor, createSlideTrack, trackReducer } from "@useombra/core/slide-track";
import type {
  TrackAction,
  TrackGallery,
  TrackSettings,
  TrackState,
} from "@useombra/core/slide-track";
import type { MorphEngine } from "@useombra/core/types";
import { navigateTo, stepFrom } from "@useombra/core/viewer";
import type { GestureState, Viewer } from "@useombra/core/viewer";

import type { GalleryDialog } from "../../../../../registry/web/src/dialog";
import { setAttributes } from "../../../../../registry/web/src/attributes";
import { onChange } from "../../../../../registry/web/src/on-change";
import type { GalleryRecipe } from "./recipe";
import { createThumbnailButtons } from "./thumbnail-buttons";
import { createTrackSlides } from "./track-slides";
import { createViewerElements } from "./viewer-elements";

/** What a render writes. */
export type Snapshot = {
  gallery: GalleryState;
  /** The active photo's position. */
  index: number;
  engine: MorphEngine;
  chrome: ChromeVisibility;
  gestures: GestureState;
  /** Photos whose full-size file can paint. */
  sharp: ReadonlySet<string>;
};

export type OpenViewerOptions = {
  recipe: GalleryRecipe;
  root: GalleryRoot;
  viewer: Viewer;
  dialog: GalleryDialog;
  gallery: Live<TrackGallery>;
  settings: Live<TrackSettings>;
  /** Renders before the next frame. */
  queueRender: () => void;
  /** Renders before it returns. */
  render: () => void;
};

/**
 * The viewer's elements, from an open to the end of its close: it puts them on the page and hands
 * each to the core. `paint` writes a render to them, and `committed` runs what follows a render.
 */
export function openViewer(options: OpenViewerOptions, first: Snapshot) {
  const { recipe, root, viewer, dialog, gallery, settings, queueRender, render } = options;
  const { items } = recipe;
  const elements = createViewerElements(recipe);
  const { backdrop, content, track: trackNode, live } = elements;
  const slides = createTrackSlides(recipe, root, elements.trackEnd);
  let trackState: TrackState = { centredId: null, targetId: null };
  let overflowing = false;
  // The open's first frame mounts only the photo the morph lands on, and leaves the strip alone, so
  // the tap's frame does little (MAR-599). The rest follows in a render of its own.
  let settled = false;

  const behavior = (): ScrollBehavior => (settings.current.reduced ? "auto" : "smooth");

  const changeTrack = (action: TrackAction): boolean => {
    const next = trackReducer(trackState, action);
    const changed = next !== trackState;

    trackState = next;

    return changed;
  };

  const announce = (itemId: string | null) => {
    const text = announcementFor(
      gallery.current.state.itemIds,
      itemId,
      (_itemId, position, count) => {
        const caption = items[position - 1]?.caption;

        return `Image ${position} of ${count}${caption ? `. ${caption}` : ""}`;
      },
    );

    if (text !== "" && live.textContent !== text) live.textContent = text;
  };

  const thumbnails = recipe.thumbnails
    ? createThumbnailButtons(
        items,
        elements.strip,
        elements.row,
        (itemId) => {
          navigateTo(viewer.navigation(), itemId, behavior());
        },
        (next) => {
          if (next === overflowing) return;

          overflowing = next;
          queueRender();
        },
      )
    : null;

  const presses: [HTMLButtonElement, () => void][] = [
    [elements.previous, () => stepFrom(viewer.navigation(), -1, behavior())],
    [elements.next, () => stepFrom(viewer.navigation(), 1, behavior())],
    [elements.zoomIn, viewer.zoom.zoomIn],
    [elements.zoomOut, viewer.zoom.zoomOut],
    [elements.zoomReset, viewer.zoom.home],
  ];

  for (const [button, press] of presses) {
    button.addEventListener("click", press);
    button.addEventListener("blur", (event) => {
      keepFocusInDialog(button, event.relatedTarget);
    });
  }

  content.addEventListener("keydown", (event) => {
    viewer.keydown(event, content);
  });

  const paint = ({ gallery: state, index, engine, chrome, gestures, sharp }: Snapshot) => {
    const { phase, itemIds, activeId } = state;
    const item = items[index];

    const at = (itemId: string | null) =>
      itemId === null ? -1 : (settings.current.positions.get(itemId) ?? -1);

    setAttributes(backdrop, { "data-phase": phase });
    setAttributes(content, {
      "data-engine": engine,
      "data-phase": phase,
      "data-chrome": chrome,
      "data-zoomed": gestures.zoomed ? "true" : "false",
      "data-pulling": gestures.pulling ? "true" : "false",
    });
    elements.title.textContent = item?.alt ?? "";
    elements.caption.textContent = item?.caption ?? "";
    elements.counter.textContent = `${index + 1} / ${itemIds.length}`;

    const { reach } = settings.current;

    slides.paint({
      anchors: [index, at(trackState.centredId), at(trackState.targetId)],
      reach,
      contentReach: settled ? reach : 0,
      sharp,
    });
    thumbnails?.paint(index);
    setAttributes(elements.strip, { "data-overflowing": overflowing ? "true" : "false" });

    // After the slides, which register the zoom surfaces.
    const canZoom = activeId !== null && root.zoomFor(activeId) !== null;

    setAttributes(elements.previous, { disabled: index <= 0 });
    setAttributes(elements.next, { disabled: index >= itemIds.length - 1 });
    setAttributes(elements.zoomIn, { disabled: !canZoom });
    setAttributes(elements.zoomOut, { disabled: !canZoom || !gestures.zoomed });
    setAttributes(elements.zoomReset, { disabled: !canZoom || !gestures.zoomed });
  };

  paint(first);
  announce(first.gallery.activeId);
  document.body.append(backdrop, content);
  viewer.mountPopup(content);
  viewer.driver.mount("backdrop", backdrop);

  // The track starts on the active slide, so the slides are on the page by now.
  const track = createSlideTrack(trackNode, {
    gallery,
    settings,
    hold: viewer.trackHold,
    send: (action) => {
      if (changeTrack(action)) queueRender();
    },
    commit: (action) => {
      if (changeTrack(action)) render();
    },
    rested: announce,
  });

  const unregisterTrack = root.registerSlides(track);

  dialog.setOpen(true);

  const parts = [
    dialog.attach("title", elements.title),
    dialog.attach("description", elements.caption),
    dialog.attach("close", elements.close, { id: "close" }),
    dialog.attach("backdrop", backdrop),
    dialog.content(content, () => elements.close),
  ];

  const settling = setTimeout(() => {
    settled = true;
    queueRender();
  });

  const activeChanged = onChange((activeId: string | null) => {
    track.snapToActive(behavior());

    // A change that does not scroll still has one announcement. A swipe waits for its rest.
    if (track.settled() && activeId !== null && track.centred() === activeId) announce(activeId);

    return undefined;
  });

  const stripStarted = onChange((ready: boolean) => {
    if (ready) thumbnails?.start();

    return undefined;
  });

  const stripMoved = onChange((..._moved: [string | null, string, boolean, boolean]) => {
    thumbnails?.centre(behavior());

    return undefined;
  });

  return {
    paint,

    committed({ gallery: { activeId, phase } }: Snapshot) {
      activeChanged.set(activeId);
      stripStarted.set(settled);
      stripMoved.set(activeId, phase, overflowing, settled);
    },

    /** Gives the page back and takes the elements off it. */
    close() {
      clearTimeout(settling);
      dialog.setOpen(false);

      for (const stop of parts) stop();

      unregisterTrack();
      track.destroy();
      thumbnails?.destroy();
      slides.destroy();
      viewer.driver.mount("backdrop", null);
      viewer.mountPopup(null);
      backdrop.remove();
      content.remove();
    },
  };
}

export type OpenViewer = ReturnType<typeof openViewer>;
