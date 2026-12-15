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
            .locator("[data-slot=ombra-slide] img[src*='/07-']")
            .evaluate((image: HTMLImageElement) => image.currentSrc),
        )
        .toContain("07-1600.webp");

      for (const [from, to] of [
        [6, 7],
        [7, 6],
      ]) {
        // Far slides are not rendered (MAR-580), so a slide is found by its photo, not its index.
        const destination = await track.evaluate((node, target) => {
          const file = `/${String(target + 1).padStart(2, "0")}-`;

          const slide = Array.from(node.querySelectorAll("[data-slot=ombra-slide]")).find((part) =>
            part.querySelector("img")?.getAttribute("src")?.includes(file),
          )!;

          const rect = slide.getBoundingClientRect();
          const trackRect = node.getBoundingClientRect();

          return (
            node.scrollLeft + rect.left + rect.width / 2 - trackRect.left - trackRect.width / 2
          );
        }, to);

        await track.evaluate(
          (node, indices) => {
            // By slide: only the slides near the active one hold an image (MAR-57).
            const images = indices.map((index) =>
              node.querySelector<HTMLImageElement>(
                `[data-slot=ombra-slide] img[src*='/${String(index + 1).padStart(2, "0")}-']`,
              )!,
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
                photos: images.map((image) => {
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

  // MAR-57, MAR-580: a large gallery renders only the slides near the one in view, and spacers
  // hold the rest of the track at its length. A slide the fling passes already shows its
  // thumbnail, and the number of slide elements stays bounded.
  test("a 5,000-photo gallery flings to the end and back with a bounded number of slides", async ({
    page,
  }) => {
    await page.goto("/spike?engine=fade&photos=5000");
    await page.locator("[data-slot=ombra-trigger]").first().click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

    const track = page.locator("[data-slot=ombra-track]");
    const slideImages = track.locator("[data-slot=ombra-slide] img");

    await expect
      .poll(() => track.locator("[data-slot=ombra-slide]").count())
      .toBeLessThanOrEqual(9);
    await expect.poll(() => slideImages.count()).toBeLessThanOrEqual(7);

    // A script scroll, which moves no active item, at one and a half slides a frame: about
    // 30,000 px/s on a phone, faster than a real fling. Each way jumps most of the track at once
    // and flings the last 40 slides. Headless WebKit on Linux spends 60 to 300 ms painting each
    // frame on a busy CI runner, so every frame counts against the test's 30 s (MAR-577). The
    // jump is a scroll like any other, and its frame is checked.
    const fling = await track.evaluate(async (node) => {
      const pitch =
        Number.parseFloat(node.style.getPropertyValue("--ombra-slide-width")) +
        Number.parseFloat(node.style.getPropertyValue("--ombra-slide-gap"));

      const step = 1.5 * pitch;
      const end = node.scrollWidth - node.clientWidth;
      let missing = 0;
      let mostSlides = 0;
      let mostImages = 0;

      node.style.scrollSnapType = "none";

      const run = (to: number) =>
        new Promise<void>((done) => {
          const sign = Math.sign(to - node.scrollLeft);
          let jumped = false;

          const frame = () => {
            const view = node.getBoundingClientRect();
            const slides = node.querySelectorAll<HTMLElement>("[data-slot=ombra-slide]");

            // What this frame paints, after the last frame's scroll has been handled: a spacer
            // in view is a slide that did not render in time.
            for (const part of node.querySelectorAll<HTMLElement>(
              "[data-slot=ombra-slide], [data-slot=ombra-slide-spacer]",
            )) {
              const box = part.getBoundingClientRect();
              const shown = box.right > view.left && box.left < view.right;

              if (shown && !part.querySelector("img")) missing += 1;
            }

            mostSlides = Math.max(mostSlides, slides.length);
            mostImages = Math.max(
              mostImages,
              node.querySelectorAll("[data-slot=ombra-slide] img").length,
            );

            if (Math.abs(node.scrollLeft - to) < 1) {
              done();

              return;
            }

            node.scrollLeft = jumped
              ? sign > 0
                ? Math.min(to, node.scrollLeft + step)
                : Math.max(to, node.scrollLeft - step)
              : to - sign * 40 * pitch;
            jumped = true;
            requestAnimationFrame(frame);
          };

          requestAnimationFrame(frame);
        });

      const edge = () => {
        const slides = node.querySelectorAll<HTMLElement>("[data-slot=ombra-slide]");
        const view = node.getBoundingClientRect();

        return {
          first: slides[0]!.getBoundingClientRect().left >= view.left - 1,
          last: slides[slides.length - 1]!.getBoundingClientRect().right <= view.right + 1,
        };
      };

      await run(end);

      const atEnd = edge().last;

      await run(0);

      const atStart = edge().first;

      node.style.scrollSnapType = "";

      return { missing, mostSlides, mostImages, atEnd, atStart };
    });

    expect(fling.missing).toBe(0);
    expect(fling.atEnd).toBe(true);
    expect(fling.atStart).toBe(true);
    // The active slide's window and the centred slide's: never more than two of nine slides,
    // and two of seven images.
    expect(fling.mostSlides).toBeLessThanOrEqual(18);
    expect(fling.mostImages).toBeLessThanOrEqual(14);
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
      let missing = 0;
      let images = 0;

      return new Promise<{ missing: number; images: number }>((done) => {
        const frame = () => {
          const view = node.getBoundingClientRect();

          // Slides mount and unmount as the track moves (MAR-580), so each frame reads them anew.
          // A spacer on screen is a slide that did not render in time.
          const parts = node.querySelectorAll<HTMLElement>(
            "[data-slot=ombra-slide], [data-slot=ombra-slide-spacer]",
          );

          for (const part of parts) {
            const box = part.getBoundingClientRect();

            if (box.right > view.left && box.left < view.right && !part.querySelector("img")) {
              missing += 1;
            }
          }

          images = Math.max(images, node.querySelectorAll("img").length);

          if (parts[parts.length - 1]?.dataset.active === "true" && node.dataset.settled) {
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
