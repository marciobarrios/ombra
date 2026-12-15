import { expect, test } from "@playwright/test";

import {
  formatDuration,
  initialVideoState,
  retriesMuted,
  videoPlayback,
  videoReducer,
} from "../registry/ombra/video-playback";

// MAR-63: a video slide plays only while it is the open, active slide.
test.describe("video playback", () => {
  test("plays only on the active slide once the viewer has opened", () => {
    expect(videoPlayback("a", "a", "open")).toBe("play");
    expect(videoPlayback("a", "a", "opening")).toBe("pause");
    expect(videoPlayback("a", "a", "closing")).toBe("pause");
    expect(videoPlayback("a", "a", "closed")).toBe("pause");
    expect(videoPlayback("a", "b", "open")).toBe("pause");
    expect(videoPlayback("a", null, "open")).toBe("pause");
  });

  test("retries muted only when the browser refused sound", () => {
    expect(retriesMuted("NotAllowedError", false)).toBe(true);
    expect(retriesMuted("NotAllowedError", true)).toBe(false);
    expect(retriesMuted("AbortError", false)).toBe(false);
    expect(retriesMuted("NotSupportedError", false)).toBe(false);
  });

  test("shows once, then stays shown", () => {
    const shown = videoReducer(initialVideoState, { type: "playback-started" });

    expect(shown).toEqual({ shown: true });
    expect(videoReducer(shown, { type: "slide-opened" })).toBe(shown);
    expect(videoReducer(initialVideoState, { type: "slide-opened" })).toEqual({ shown: true });
    expect(videoReducer(initialVideoState, { type: "playback-refused" })).toEqual({ shown: true });
  });

  // MAR-78: the tile shows a video's length as a clock.
  test("formats a duration as a clock", () => {
    expect(formatDuration(7)).toBe("0:07");
    expect(formatDuration(9.4)).toBe("0:09");
    expect(formatDuration(750)).toBe("12:30");
    expect(formatDuration(3723)).toBe("1:02:03");
    expect(formatDuration(-1)).toBeNull();
    expect(formatDuration(Number.NaN)).toBeNull();
  });
});
