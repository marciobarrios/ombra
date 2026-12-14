import { expect, test } from "@playwright/test";

import { photos } from "../apps/docs/app/spike/photos";

const photoCount = photos.length;

test.describe("spike navigation", () => {
  for (const input of ["keyboard", "buttons"] as const) {
    test(`${input} arrows slide smoothly without resizing or downgrading photos`, async ({
      page,
      isMobile,
    }) => {
      if (!isMobile) await page.setViewportSize({ width: 1520, height: 1648 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto("/spike?engine=fade");
      await page
        .getByRole("button", { name: "Snowy peaks under the Milky Way", exact: true })
        .click();
      await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

      const track = page.locator("[data-slot=ombra-track]");

      await track.evaluate((node) => {
        const scrollTo = node.scrollTo.bind(node);

        Object.defineProperty(node, "scrollTo", {
          value(options: ScrollToOptions) {
            node.dataset.navigationBehavior = options.behavior;
            scrollTo(options);
          },
        });
      });

      await expect
        .poll(() =>
          track
            .locator("[data-slot=ombra-slide]")
            .nth(6)
            .locator("img")
            .evaluate((image: HTMLImageElement) => image.currentSrc),
        )
        .toContain("07-1600.webp");

      for (const [from, to] of [
        [6, 7],
        [7, 6],
      ]) {
        const destination = await track.evaluate((node, target) => {
          const slide = node.querySelectorAll("[data-slot=ombra-slide]")[target];
          const rect = slide.getBoundingClientRect();
          const trackRect = node.getBoundingClientRect();

          return (
            node.scrollLeft + rect.left + rect.width / 2 - trackRect.left - trackRect.width / 2
          );
        }, to);

        await track.evaluate(
          (node, indices) => {
            // By slide: only the slides near the active one hold an image (MAR-57).
            const images = Array.from(node.querySelectorAll("[data-slot=ombra-slide]"), (slide) =>
              slide.querySelector("img")!,
            );

            const frames: {
              left: number;
              photos: { width: number; height: number; source: string }[];
            }[] = [];

            const start = performance.now();

            delete node.dataset.navigationFrames;
            delete node.dataset.navigationBehavior;

            const sample = () => {
              frames.push({
                left: node.scrollLeft,
                photos: indices.map((index) => {
                  const image = images[index];
                  const rect = image.getBoundingClientRect();

                  const scale = Math.min(
                    rect.width / image.naturalWidth,
                    rect.height / image.naturalHeight,
                  );

                  return {
                    width: image.naturalWidth * scale,
                    height: image.naturalHeight * scale,
                    source: image.currentSrc,
                  };
                }),
              });

              if (performance.now() - start < 1100) requestAnimationFrame(sample);
              else node.dataset.navigationFrames = JSON.stringify(frames);
            };

            sample();
          },
          [from, to],
        );

        if (input === "keyboard") await page.keyboard.press(to > from ? "ArrowRight" : "ArrowLeft");
        else
          await page
            .getByRole("button", { name: to > from ? "Next photo" : "Previous photo", exact: true })
            .click();

        // Native scroll duration and rAF cadence vary across WebKit platforms.
        // Check the requested behavior and landing position instead of frame count.
        await expect(track).toHaveAttribute("data-navigation-behavior", "smooth");
        await expect(page.locator("[data-slot=ombra-counter]")).toHaveText(
          `${to + 1} / ${photoCount}`,
        );
        await expect(track).toHaveAttribute("data-navigation-frames", /./);

        const frames: {
          left: number;
          photos: { width: number; height: number; source: string }[];
        }[] = JSON.parse((await track.getAttribute("data-navigation-frames"))!);

        const start = frames[0];
        const distance = (await track.evaluate((node) => node.scrollLeft)) - start.left;

        expect(Math.abs(distance)).toBeGreaterThan(100);
        // The recorder measures image stability, not the native scroll duration.
        // A busy runner can still be scrolling when its sampling window ends.
        await expect
          .poll(() =>
            track.evaluate((node, target) => Math.abs(node.scrollLeft - target), destination),
          )
          .toBeLessThan(3);

        for (const [photoIndex, photo] of start.photos.entries()) {
          expect(photo.width).toBeGreaterThan(100);
          expect(photo.height).toBeGreaterThan(100);

          for (const frame of frames) {
            expect(Math.abs(frame.photos[photoIndex].width - photo.width)).toBeLessThan(2);
            expect(Math.abs(frame.photos[photoIndex].height - photo.height)).toBeLessThan(2);

            // An outgoing full-resolution photo must not swap back to its thumbnail.
            if (photoIndex === 0) expect(frame.photos[photoIndex].source).toBe(photo.source);
          }
        }
      }
    });
  }

  test("a resize keeps the active slide centred", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/spike?engine=fade");
    await page
      .getByRole("button", { name: "Snowy peaks under the Milky Way", exact: true })
      .click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

    const counter = page.locator("[data-slot=ombra-counter]");
    const text = await counter.textContent();
    const track = page.locator("[data-slot=ombra-track]");

    const offCentre = () =>
      track.evaluate((node) => {
        const slide = node.querySelector<HTMLElement>("[data-slot=ombra-slide][data-active=true]");
        const rect = slide!.getBoundingClientRect();
        const trackRect = node.getBoundingClientRect();

        return Math.abs(rect.left + rect.width / 2 - trackRect.left - trackRect.width / 2);
      });

    for (const width of [760, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(offCentre).toBeLessThan(2);
      await expect(counter).toHaveText(text!);
    }
  });

  // MAR-24: only the active photo and its neighbours load in full, and a photo whose files
  // fail shows a fallback in its box without stopping navigation.
  test("loads one neighbour ahead and steps past a failed photo", async ({ page }) => {
    await page.route(/\/photos\/08-/, (route) => route.abort());
    await page.goto("/spike?engine=fade");
    await page.waitForLoadState("networkidle");

    const large: string[] = [];

    page.on("request", (request) => {
      const file = /\/photos\/(\d+)-1600\./.exec(request.url())?.[1];

      if (file) large.push(file);
    });

    await page
      .getByRole("button", { name: "Snowy peaks under the Milky Way", exact: true })
      .click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");
    await expect.poll(() => [...new Set(large)].sort()).toEqual(["06", "07", "08"]);

    const counter = page.locator("[data-slot=ombra-counter]");
    const active = page.locator("[data-slot=ombra-slide][data-active=true]");

    await page.getByRole("button", { name: "Next photo" }).click();
    await expect(counter).toHaveText(`8 / ${photoCount}`);
    await expect(active.locator("[data-slot=ombra-media]")).toHaveAttribute("data-status", "error");
    await expect(active.locator("[data-slot=ombra-media-fallback]")).toBeVisible();

    await page.getByRole("button", { name: "Next photo" }).click();
    await expect(counter).toHaveText(`9 / ${photoCount}`);
    await expect(active.locator("[data-slot=ombra-media]")).toHaveAttribute(
      "data-status",
      "loaded",
    );
    // Never further ahead than one photo past the active one.
    expect(large.every((file) => Number(file) <= 10)).toBe(true);
  });

  // MAR-57: a large gallery mounts only the slides near the one in view. Every slide box stays,
  // so the track keeps its length, and a slide the fling passes already shows its thumbnail.
  test("a 300-photo gallery flings to the end with a bounded number of images", async ({
    page,
  }) => {
    await page.goto("/spike?engine=fade&photos=300");
    await page.locator("[data-slot=ombra-trigger]").first().click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

    const track = page.locator("[data-slot=ombra-track]");
    const slideImages = track.locator("[data-slot=ombra-slide] img");

    await expect(track.locator("[data-slot=ombra-slide]")).toHaveCount(300);
    await expect.poll(() => slideImages.count()).toBeLessThanOrEqual(7);

    // A script scroll, which moves no active item, to the end at one and a half slides a
    // frame: about 30,000 px/s on a phone, faster than a real fling. It jumps most of the way
    // at once and flings the last 60 slides. Headless WebKit on Linux spends 60 to 300 ms
    // painting each frame on a busy CI runner, so 200 frames over all 300 slides could outlast
    // the test's 30 s (MAR-577). The jump is a scroll like any other, and its frame is checked.
    const fling = await track.evaluate(async (node) => {
      const slides = node.querySelectorAll<HTMLElement>("[data-slot=ombra-slide]");
      const pitch = Math.abs(slides[1]!.offsetLeft - slides[0]!.offsetLeft);
      const step = 1.5 * pitch;
      const end = node.scrollWidth - node.clientWidth;
      let missing = 0;
      let jumped = false;

      node.style.scrollSnapType = "none";

      await new Promise<void>((done) => {
        const frame = () => {
          const view = node.getBoundingClientRect();

          // What this frame paints, after the last frame's scroll has been handled.
          for (const slide of slides) {
            const box = slide.getBoundingClientRect();

            if (box.right > view.left && box.left < view.right && !slide.querySelector("img")) {
              missing += 1;
            }
          }

          if (node.scrollLeft >= end - 1) {
            done();

            return;
          }

          node.scrollLeft = jumped ? Math.min(end, node.scrollLeft + step) : end - 60 * pitch;
          jumped = true;
          requestAnimationFrame(frame);
        };

        requestAnimationFrame(frame);
      });

      // Counted at the end, before the track glides back to the active slide it never left.
      const images = node.querySelectorAll("[data-slot=ombra-slide] img").length;
      const last = slides[slides.length - 1]!.getBoundingClientRect();
      const view = node.getBoundingClientRect();

      node.style.scrollSnapType = "";

      return { missing, images, atEnd: last.right <= view.right + 1 };
    });

    expect(fling.missing).toBe(0);
    expect(fling.atEnd).toBe(true);
    // The active slide's window and the centred slide's: never more than two of seven.
    expect(fling.images).toBeLessThanOrEqual(14);
  });

  // MAR-31: a long jump lands a few slides short at once and glides the rest, so it never races
  // past slides that cannot mount in time, and the strip mounts only the thumbnails near its view.
  test("a 500-photo gallery jumps from its first photo to its last with few images", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/spike?engine=fade&photos=500");
    await page.locator("[data-slot=ombra-trigger]").first().click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

    const strip = page.locator("[data-slot=ombra-thumbnails]");
    const thumbnails = strip.locator("[data-slot=ombra-thumbnail]");

    await expect(thumbnails).toHaveCount(500);
    await expect.poll(() => strip.locator("img").count()).toBeGreaterThan(1);
    expect(await strip.locator("img").count()).toBeLessThan(100);

    const track = page.locator("[data-slot=ombra-track]");

    // Each frame of the jump: slides on screen with no image, and the most images in the track.
    const sample = track.evaluate((node) => {
      const slides = node.querySelectorAll<HTMLElement>("[data-slot=ombra-slide]");
      let missing = 0;
      let images = 0;

      return new Promise<{ missing: number; images: number }>((done) => {
        const frame = () => {
          const view = node.getBoundingClientRect();

          for (const slide of slides) {
            const box = slide.getBoundingClientRect();

            if (box.right > view.left && box.left < view.right && !slide.querySelector("img")) {
              missing += 1;
            }
          }

          images = Math.max(images, node.querySelectorAll("img").length);

          if (slides[slides.length - 1]!.dataset.active === "true" && node.dataset.settled) {
            done({ missing, images });

            return;
          }

          requestAnimationFrame(frame);
        };

        node.addEventListener("scrollend", () => (node.dataset.settled = "true"));
        requestAnimationFrame(frame);
      });
    });

    // Clicked where it is, far off the strip's start, so the strip has to follow it.
    await thumbnails.last().dispatchEvent("click");

    const jump = await sample;

    expect(jump.missing).toBe(0);
    expect(jump.images).toBeLessThanOrEqual(14);
    await expect(thumbnails.last()).toHaveAttribute("data-active", "true");
    await expect(thumbnails.last()).toBeInViewport();
    expect(await strip.locator("img").count()).toBeLessThan(100);
  });
});
