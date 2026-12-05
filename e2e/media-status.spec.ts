import { expect, test } from "@playwright/test";

import { initialMediaState, mediaReducer, mediaSize } from "../registry/ombra/media-status";

// MAR-24: OmbraMedia reports whether its image painted or failed, and measures it when
// the caller gave no size.
test.describe("media status", () => {
  test("a load reports the natural size, and a repeat changes nothing", () => {
    const loaded = mediaReducer(initialMediaState, {
      type: "image-loaded",
      width: 960,
      height: 640,
    });

    expect(loaded).toEqual({
      status: "loaded",
      natural: { width: 960, height: 640 },
      thumbnail: null,
    });
    expect(mediaReducer(loaded, { type: "image-loaded", width: 960, height: 640 })).toBe(loaded);
  });

  test("a sharper file updates the width and keeps the first ratio", () => {
    const thumb = mediaReducer(initialMediaState, {
      type: "image-loaded",
      width: 960,
      height: 640,
    });

    expect(
      mediaReducer(thumb, { type: "image-loaded", width: 1600, height: 1067 }).natural,
    ).toEqual({ width: 1600, height: (1600 * 640) / 960 });
  });

  test("a failure keeps a known size, and a later load recovers", () => {
    const thumb = mediaReducer(initialMediaState, {
      type: "image-loaded",
      width: 960,
      height: 640,
    });

    const failed = mediaReducer(thumb, { type: "image-failed" });

    expect(failed).toEqual({ status: "error", natural: thumb.natural, thumbnail: null });
    expect(mediaReducer(failed, { type: "image-failed" })).toBe(failed);
    expect(mediaReducer(failed, { type: "image-loaded", width: 960, height: 640 }).status).toBe(
      "loaded",
    );
  });

  test("a new image that is still loading clears an error and keeps the size", () => {
    const thumb = mediaReducer(initialMediaState, {
      type: "image-loaded",
      width: 960,
      height: 640,
    });

    const failed = mediaReducer(thumb, { type: "image-failed" });

    expect(mediaReducer(failed, { type: "image-pending" })).toEqual({
      status: "loading",
      natural: thumb.natural,
      thumbnail: null,
    });
    expect(mediaReducer(initialMediaState, { type: "image-pending" })).toBe(initialMediaState);
  });

  test("a load with no pixels is ignored", () => {
    expect(mediaReducer(initialMediaState, { type: "image-loaded", width: 0, height: 0 })).toBe(
      initialMediaState,
    );
  });

  test("the caller's size wins, and the natural size stands in when either is missing", () => {
    const natural = { width: 960, height: 640 };
    const state = { ...initialMediaState, natural };

    expect(mediaSize(1600, 1067, state)).toEqual({ width: 1600, height: 1067 });
    expect(mediaSize(undefined, 1067, state)).toBe(natural);
    expect(mediaSize(0, 0, state)).toBe(natural);
    expect(mediaSize(undefined, undefined, initialMediaState)).toBeNull();
  });

  // MAR-390: until the image loads, the trigger's thumbnail lends its size.
  test("the thumbnail boxes the media until the image reports a size", () => {
    const measured = mediaReducer(initialMediaState, {
      type: "thumbnail-measured",
      width: 960,
      height: 640,
    });

    expect(mediaSize(undefined, undefined, measured)).toEqual({ width: 960, height: 640 });
    expect(measured.status).toBe("loading");
    expect(mediaReducer(measured, { type: "thumbnail-measured", width: 960, height: 640 })).toBe(
      measured,
    );
    expect(mediaReducer(measured, { type: "thumbnail-measured", width: 0, height: 0 })).toBe(
      measured,
    );
  });

  test("an image of the thumbnail's shape keeps its ratio, and another shape replaces it", () => {
    const measured = mediaReducer(initialMediaState, {
      type: "thumbnail-measured",
      width: 960,
      height: 640,
    });

    // 1600 × 1066 rounds the same 3:2 photo differently.
    expect(
      mediaReducer(measured, { type: "image-loaded", width: 1600, height: 1066 }).natural,
    ).toEqual({ width: 1600, height: (1600 * 640) / 960 });

    // The open shows the thumbnail's own file first, which does not fix the size.
    const shown = mediaReducer(
      mediaReducer(initialMediaState, { type: "thumbnail-measured", width: 400, height: 400 }),
      { type: "image-loaded", width: 400, height: 400 },
    );

    expect(shown).toMatchObject({ status: "loaded", natural: null });
    expect(
      mediaReducer(shown, { type: "image-loaded", width: 1600, height: 1066 }).natural,
    ).toEqual({ width: 1600, height: 1066 });
    // A square thumbnail cropped from a landscape photo.
    expect(
      mediaReducer(
        mediaReducer(initialMediaState, { type: "thumbnail-measured", width: 400, height: 400 }),
        { type: "image-loaded", width: 1600, height: 1066 },
      ).natural,
    ).toEqual({ width: 1600, height: 1066 });
  });
});
