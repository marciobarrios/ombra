import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { photos } from "../apps/docs/app/spike/photos";

// MAR-140: OmbraMedia registers the box a morph lands on, whatever renders the image.
// The /spike/media bench puts a Next.js Image inside it, with a caption in the slide.

type Rect = { x: number; y: number; width: number; height: number };

/** Where a flight finished, and the boxes it should have landed on at that moment. */
type Landing = { flight: Rect; media: Rect | null; thumb: Rect | null };

declare global {
  interface Window {
    mediaLandings?: Landing[];
    flightSources?: string[];
  }
}

const items = photos.slice(0, 4);
const second = items[1];

if (!second) throw new Error("The bench needs a second photo.");

/** Records each flight's box when its animation finishes, before the viewer removes it. */
function recordLandings() {
  const landings: Landing[] = [];
  const animate = Element.prototype.animate;

  const box = (element: Element | null): Rect | null => {
    if (!element) return null;

    const rect = element.getBoundingClientRect();

    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  };

  window.mediaLandings = landings;

  Element.prototype.animate = function (this: Element, ...args) {
    const animation = animate.apply(this, args);

    if (this.matches("[data-slot=ombra-flight]")) {
      void animation.finished.then(
        () => {
          const flight = box(this);

          if (!this.isConnected || !flight) return;

          landings.push({
            flight,
            media: box(
              document.querySelector(
                "[data-slot=ombra-slide][data-active=true] [data-slot=ombra-media]",
              ),
            ),
            thumb: box(document.querySelectorAll("[data-slot=ombra-trigger] img")[1] ?? null),
          });
        },
        () => undefined,
      );
    }

    return animation;
  };
}

function expectSameBox(actual: Rect | null | undefined, expected: Rect | null | undefined) {
  expect(actual).toBeTruthy();
  expect(expected).toBeTruthy();

  for (const key of ["x", "y", "width", "height"] as const) {
    expect(Math.abs((actual?.[key] ?? 0) - (expected?.[key] ?? 0))).toBeLessThan(1);
  }
}

function sameBox(a: Rect | null, b: Rect | null) {
  return (
    a !== null &&
    b !== null &&
    (["x", "y", "width", "height"] as const).every((key) => Math.abs(a[key] - b[key]) < 1)
  );
}

const viewer = (page: Page) => page.locator("[data-slot=ombra-viewer]");

async function landings(page: Page): Promise<Landing[]> {
  return page.evaluate(() => window.mediaLandings ?? []);
}

test.describe("OmbraMedia around a Next.js Image", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(recordLandings);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/spike/media");
    // A click before hydration does nothing.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const trigger = document.querySelector("[data-slot=ombra-trigger]");

          return trigger
            ? Object.keys(trigger).some((key) => key.startsWith("__reactProps"))
            : false;
        }),
      )
      .toBe(true);
  });

  test("the open and close morph land on the Next.js Image", async ({ page }) => {
    await page.getByRole("button", { name: second.alt, exact: true }).click();
    await expect(viewer(page)).toHaveAttribute("data-phase", "open", { timeout: 10_000 });
    await expect(page.locator("[data-slot=ombra-flight]")).toHaveCount(0);

    const media = page.locator("[data-slot=ombra-slide][data-active=true] [data-slot=ombra-media]");
    // Next.js marks the images it renders, and serves them through its optimiser.
    const image = media.locator("img[data-nimg]");

    await expect(image).toHaveAttribute("srcset", /\/_next\/image/);
    await expect(media).toHaveCSS("visibility", "visible");

    // The media is the image's own box, at its intrinsic ratio. The bench caps it at 70% of
    // its frame, so it is not the box a plain fit would give.
    const mediaBox = await media.boundingBox();
    const imageBox = await image.boundingBox();
    const frameBox = await media.locator("..").boundingBox();

    expectSameBox(imageBox, mediaBox);
    expect(mediaBox?.width ?? 0).toBeLessThan((frameBox?.width ?? 0) * 0.71);
    expect((mediaBox?.width ?? 0) / (mediaBox?.height ?? 1)).toBeCloseTo(
      second.width / second.height,
      2,
    );

    // A flight runs its transform and its corner radius as two animations; both land.
    const [opening] = await landings(page);

    expectSameBox(opening?.flight, opening?.media);
    expectSameBox(opening?.media, mediaBox);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden({ timeout: 10_000 });
    await expect(page.locator("[data-slot=ombra-flight]")).toHaveCount(0);

    const all = await landings(page);
    const closing = all.at(-1);

    // The open's landings, then the close's, and nothing in between.
    expect(all.length).toBeGreaterThan(1);
    expect(all.filter((landing) => sameBox(landing.flight, landing.media)).length).toBe(
      all.length / 2,
    );
    expectSameBox(closing?.flight, closing?.thumb);
    await expect(page.getByRole("button", { name: second.alt, exact: true })).toBeFocused();
  });

  // MAR-390: the bench gives the third photo's media no size.
  test("media without a size morphs from the thumbnail's ratio before its image loads", async ({
    page,
  }) => {
    const third = items[2];
    let release = () => {};

    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    if (!third) throw new Error("The bench needs a third photo.");

    // Hold the full-size file, so the open cannot measure it.
    await page.route(/\/_next\/image\?url=%2Fphotos%2F03-/, async (route) => {
      await held;
      await route.continue();
    });

    await page.getByRole("button", { name: third.alt, exact: true }).click();
    await expect(viewer(page)).toHaveAttribute("data-phase", "open", { timeout: 10_000 });

    const media = page.locator("[data-slot=ombra-slide][data-active=true] [data-slot=ombra-media]");
    const before = await media.boundingBox();
    const [opening] = await landings(page);

    expectSameBox(opening?.flight, opening?.media);
    expect((before?.width ?? 0) / (before?.height ?? 1)).toBeCloseTo(third.width / third.height, 2);

    // The file's own size agrees with the thumbnail's ratio, so the box stays put.
    release();
    await expect
      .poll(() =>
        media
          .locator("img")
          .evaluate(
            (image: HTMLImageElement) =>
              image.complete && image.naturalWidth > 0 && image.currentSrc.includes("03-1600"),
          ),
      )
      .toBe(true);
    expectSameBox(await media.boundingBox(), before);
  });
});

// MAR-63: a video item morphs from its poster, plays once open, and pauses when it leaves.
test.describe("video items", () => {
  for (const [name, url] of [
    ["React", "/docs/examples/video"],
    ["Svelte", "/spike/svelte?bench=video"],
    ["Vue", "/spike/vue?bench=video"],
    ["Web Components", "/spike/web?bench=video"],
    ["Solid", "/spike/solid?bench=video"],
  ] as const) {
    test(`a video plays once the viewer opens and pauses on a swipe away (${name})`, async ({
      page,
    }) => {
      await page.goto(url);
      await page.getByRole("button", { name: /^Play video: A girl leaps/ }).click();

      const dialog = page.getByRole("dialog");
      const video = page.locator("[data-slot=ombra-slide][data-active=true] video");

      await expect(video).toHaveAttribute("data-shown", "true");
      await expect
        .poll(() =>
          video.evaluate((element: HTMLVideoElement) => !element.paused && element.currentTime > 0),
        )
        .toBe(true);
      // A video slide has no zoom surface.
      await expect(dialog.getByRole("button", { name: "Zoom in" })).toBeDisabled();

      const first = page.locator("[data-slot=ombra-slide]").first().locator("video");

      await dialog.getByRole("button", { name: "Next photo" }).click();
      await expect
        .poll(() => first.evaluate((element: HTMLVideoElement) => element.paused))
        .toBe(true);

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });
  }

  test.describe("on a dense screen", () => {
    // The tile's `srcset` picks the 960px poster, while the slide starts on the 640px one.
    test.use({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 4 });

    test("a video flies its tile's poster while the slide's is still loading", async ({ page }) => {
      // Never answered, so the slide's own image cannot load.
      await page.route(/flight-640\.webp/, () => {});

      await page.addInitScript(() => {
        const sources: string[] = [];
        const decode = HTMLImageElement.prototype.decode;

        window.flightSources = sources;

        // The viewer decodes the slide's sharp file off the page. It is the tile's file here, so
        // it would be ready at once, unlike the larger file of a real gallery.
        HTMLImageElement.prototype.decode = function (this: HTMLImageElement) {
          return this.isConnected ? decode.call(this) : new Promise<void>(() => {});
        };

        new MutationObserver(() => {
          const image = document.querySelector("[data-slot=ombra-flight] img");

          if (!image) return;

          const src = image.getAttribute("src") ?? "";

          if (!sources.includes(src)) sources.push(src);
        }).observe(document, { childList: true, subtree: true });
      });

      await page.goto("/docs/examples/video");

      const tile = page.getByRole("button", { name: /^Play video: A girl leaps/ });

      await expect
        .poll(() =>
          tile
            .locator("img")
            .evaluate((image: HTMLImageElement) => (image.complete ? image.currentSrc : "")),
        )
        .toContain("flight-960.webp");
      await tile.click();
      await expect(viewer(page)).toHaveAttribute("data-phase", "open", { timeout: 10_000 });
      expect(await page.evaluate(() => window.flightSources)).toEqual([
        expect.stringContaining("flight-960.webp"),
      ]);
    });
  });

  test("a finger on a playing video changes slide and pulls to dismiss", async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium" || !test.info().project.name.includes("mobile"),
      "Needs CDP touch input",
    );

    await page.goto("/docs/examples/video");

    const cdp = await context.newCDPSession(page);
    const dialog = page.getByRole("dialog");
    const active = page.locator("[data-slot=ombra-slide][data-active=true]");
    const video = active.locator("video");

    const drag = async (dx: number, dy: number) => {
      await page.getByRole("button", { name: /^Play video: A girl leaps/ }).tap();
      await expect(video).toHaveAttribute("data-shown", "true");

      const box = await video.boundingBox();

      if (!box) throw new Error("video had no box");

      const x = box.x + box.width * 0.7;
      const y = box.y + box.height * 0.3;

      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });

      for (let step = 1; step <= 8; step += 1) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + dx * step, y: y + dy * step }],
        });
      }

      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };

    await drag(0, 25);
    await expect(dialog).toBeHidden();

    await drag(-25, 0);
    await expect(active).toHaveAttribute("aria-label", /^2 of /);
  });
});
