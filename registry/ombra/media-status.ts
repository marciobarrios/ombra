// What `OmbraMedia` knows about the image inside it: whether it has painted or failed, and
// the natural size it reported, which stands in for a `width` and `height` the caller left out.
// Until the image reports one, the trigger's loaded thumbnail lends its size (MAR-390).

export type MediaStatus = "loading" | "loaded" | "error";

export type MediaSize = { width: number; height: number };

export type MediaState = {
  status: MediaStatus;
  natural: MediaSize | null;
  /** The thumbnail's natural size, which boxes the media until the image reports its own. */
  thumbnail: MediaSize | null;
};

export type MediaAction =
  | { type: "image-loaded"; width: number; height: number }
  | { type: "image-failed" }
  | { type: "image-pending" }
  | { type: "thumbnail-measured"; width: number; height: number };

export const initialMediaState: MediaState = { status: "loading", natural: null, thumbnail: null };

/**
 * How far apart two ratios may be and still count as the same photo: a thumbnail's pixel
 * size rounds its ratio, and a box that jumped by that rounding would look like a glitch.
 */
const SAME_RATIO = 0.01;

function sameRatio(a: MediaSize, b: MediaSize): boolean {
  const ratio = a.width / a.height;

  return Math.abs(ratio - b.width / b.height) <= ratio * SAME_RATIO;
}

/** Returns the same state when nothing changes, so a repeated event does not re-render. */
export function mediaReducer(state: MediaState, action: MediaAction): MediaState {
  switch (action.type) {
    case "image-loaded": {
      if (!(action.width > 0) || !(action.height > 0)) return state;

      const { thumbnail } = state;

      // An open shows the thumbnail in the media while its own file loads. That file says
      // nothing new about the photo's size, so the thumbnail's stays only a stand-in.
      if (
        thumbnail?.width === action.width &&
        thumbnail.height === action.height &&
        !state.natural
      ) {
        return state.status === "loaded" ? state : { ...state, status: "loaded" };
      }

      // The first file sets the ratio, and a later, sharper one only the width: the box has
      // already painted, and a ratio rounded differently would move it. A thumbnail's ratio
      // holds the same way, unless the file shows the photo is another shape, as one a CDN
      // cropped would.
      const ratioFrom =
        state.natural ?? (thumbnail && sameRatio(thumbnail, action) ? thumbnail : null);

      const natural = ratioFrom
        ? { width: action.width, height: (action.width * ratioFrom.height) / ratioFrom.width }
        : { width: action.width, height: action.height };

      const same =
        state.natural?.width === natural.width && state.natural.height === natural.height;

      if (state.status === "loaded" && same) return state;

      return { ...state, status: "loaded", natural: same ? state.natural : natural };
    }

    case "image-failed":
      if (state.status === "error") return state;

      // A size the image already reported still holds: only its file failed.
      return { ...state, status: "error" };

    case "image-pending":
      if (state.status === "loading") return state;

      // The known size holds, so the box does not move while the new image loads.
      return { ...state, status: "loading" };

    case "thumbnail-measured": {
      if (!(action.width > 0) || !(action.height > 0)) return state;

      const { thumbnail } = state;

      if (thumbnail?.width === action.width && thumbnail.height === action.height) return state;

      return { ...state, thumbnail: { width: action.width, height: action.height } };
    }
  }
}

/**
 * The size the media boxes itself to: the caller's when it gave both, otherwise the image's
 * natural size once known, otherwise the thumbnail's, otherwise none yet.
 */
export function mediaSize(
  width: number | undefined,
  height: number | undefined,
  { natural, thumbnail }: MediaState,
): MediaSize | null {
  if (width !== undefined && height !== undefined && width > 0 && height > 0) {
    return { width, height };
  }

  return natural ?? thumbnail;
}
