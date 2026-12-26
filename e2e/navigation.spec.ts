import { expect, test } from "@playwright/test";

import { photos } from "../apps/docs/app/spike/photos";

import { describeStartedGalleries } from "./galleries";

const photoCount = photos.length;

describeStartedGalleries("spike navigation", (gallery) => {
  // Right to left (MAR-32), the keys mirror and the track runs the other way. The buttons
  // keep their names, so the keyboard run covers both directions' logic.
  for (const [input, dir] of [
    ["keyboard", "ltr"],
    ["buttons", "ltr"],
    ["keyboard", "rtl"],
  ] as const) {
    test(`${input} arrows slide smoothly without resizing or downgrading photos (${dir})`, async ({
      page,
      isMobile,
    }) => {
      if (!isMobile) await page.setViewportSize({ width: 1520, height: 1648 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(gallery.url(`engine=fade${dir === "rtl" ? "&dir=rtl" : ""}`));

      // The bench mirrors the page in an effect after hydration. A click that lands meanwhile
      // presses on one photo and releases on another, so nothing opens (MAR-608).
      if (dir === "rtl") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

      await page
        .getByRole("button", { name: "Snowy peaks under the Milky Way", exact: true })
        .click();
      await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

      // The controls mirror: previous sits at the inline start and next at the end, and the
      // strip runs from the start edge.
      const lefts = await page.evaluate(() => {
        const thumbnails = document.querySelectorAll("[data-slot=ombra-thumbnail]");

        return [
          document.querySelector("[data-slot=ombra-previous]"),
          document.querySelector("[data-slot=ombra-next]"),
          thumbnails[0],
          thumbnails[1],
        ].map((element) => element!.getBoundingClientRect().left);
      });

      const forward = dir === "rtl" ? -1 : 1;

      expect(Math.sign(lefts[1] - lefts[0])).toBe(forward);
      expect(Math.sign(lefts[3] - lefts[2])).toBe(forward);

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

        if (input === "keyboard")
          await page.keyboard.press(to > from === (dir === "ltr") ? "ArrowRight" : "ArrowLeft");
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
        // Reading order: right to left, the next photo comes in from the left.
        expect(Math.sign(distance)).toBe(to > from ? forward : -forward);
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
    await page.goto(gallery.url("engine=fade"));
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
    await page.goto(gallery.url("engine=fade"));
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
  // hold the rest of the track at its length. A slide the track passes already shows its
  // thumbnail, and the number of slide elements stays bounded.
  test("a 5,000-photo gallery goes to the end and flings back with a bounded number of slides", async ({
    page,
  }) => {
    // Headless WebKit on a CI runner takes about 8 s to open a viewer over 5,000 triggers and
    // spends 60 to 400 ms on each frame of the fling (MAR-577), past the default 30 s.
    test.slow();

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(gallery.url("engine=fade&photos=5000"));
    await page.locator("[data-slot=ombra-trigger]").first().click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

    const track = page.locator("[data-slot=ombra-track]");
    const counter = page.locator("[data-slot=ombra-counter]");

    await expect
      .poll(() => track.locator("[data-slot=ombra-slide]").count())
      .toBeLessThanOrEqual(9);

    // The neighbours mount a few frames after the open, so the frames count from the first one that
    // peeks in.
    await expect(track.locator("[data-slot=ombra-slide]").nth(1).locator("img")).toBeAttached();

    // Every frame while the track moves: a spacer or an empty slide on screen is a slide that
    // did not render in time, and the track never holds more than a few slides and images.
    await track.evaluate((node) => {
      const seen = { missing: 0, slides: 0, images: 0 };

      const frame = () => {
        const view = node.getBoundingClientRect();

        for (const part of node.querySelectorAll<HTMLElement>(
          "[data-slot=ombra-slide], [data-slot=ombra-slide-spacer]",
        )) {
          const box = part.getBoundingClientRect();

          if (box.right > view.left && box.left < view.right && !part.querySelector("img")) {
            seen.missing += 1;
          }
        }

        seen.slides = Math.max(
          seen.slides,
          node.querySelectorAll("[data-slot=ombra-slide]").length,
        );
        seen.images = Math.max(
          seen.images,
          node.querySelectorAll("[data-slot=ombra-slide] img").length,
        );
        node.dataset.seen = JSON.stringify(seen);
        requestAnimationFrame(frame);
      };

      requestAnimationFrame(frame);
    });

    // To the end: the navigation jumps most of the way and glides the last slides (MAR-31).
    await page.keyboard.press("End");
    await expect(counter).toHaveText("5000 / 5000");

    // Back over 20 slides with a script scroll at one and a half slides a frame: about 30,000
    // px/s on a phone, faster than a real fling. Snap is off, as during a zoomed photo's pan
    // hand-off, so the track goes where it is put. The fling stays short for WebKit's slow frames.
    await track.evaluate(async (node) => {
      const pitch =
        Number.parseFloat(node.style.getPropertyValue("--ombra-slide-width")) +
        Number.parseFloat(node.style.getPropertyValue("--ombra-slide-gap"));

      const to = node.scrollLeft - 20 * pitch;

      node.style.scrollSnapType = "none";

      await new Promise<void>((done) => {
        const frame = () => {
          if (node.scrollLeft <= to + 1) {
            done();

            return;
          }

          node.scrollLeft = Math.max(to, node.scrollLeft - 1.5 * pitch);
          requestAnimationFrame(frame);
        };

        requestAnimationFrame(frame);
      });

      node.style.scrollSnapType = "";
    });

    await expect(counter).toHaveText(/^498[01] \/ 5000$/);

    // And back to the first photo.
    await page.keyboard.press("Home");
    await expect(counter).toHaveText("1 / 5000");

    const seen: { missing: number; slides: number; images: number } = JSON.parse(
      (await track.getAttribute("data-seen"))!,
    );

    expect(seen.missing).toBe(0);
    // The active slide's window and the centred slide's, and a navigation's destination: never
    // more than three of nine slides, and two of seven images where only two windows meet.
    expect(seen.slides).toBeLessThanOrEqual(27);
    expect(seen.images).toBeLessThanOrEqual(21);
  });

  // MAR-31: a long jump lands a few slides short at once and glides the rest, so it never races
  // past slides that cannot mount in time, and the strip mounts only the thumbnails near its view.
  test("a 500-photo gallery jumps from its first photo to its last with few images", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(gallery.url("engine=fade&photos=500"));
    await page.locator("[data-slot=ombra-trigger]").first().click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");

    const strip = page.locator("[data-slot=ombra-thumbnails]");
    const thumbnails = strip.locator("[data-slot=ombra-thumbnail]");

    await expect(thumbnails).toHaveCount(500);
    await expect.poll(() => strip.locator("img").count()).toBeGreaterThan(1);
    expect(await strip.locator("img").count()).toBeLessThan(100);

    const track = page.locator("[data-slot=ombra-track]");

    // Each frame of the jump: slides on screen with no image, and the most images in the track.
    // The click comes from in here, so the jump cannot end before the sample listens for it.
    const jump = await track.evaluate((node) => {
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

        // Clicked where it is, far off the strip's start, so the strip has to follow it.
        const all = document.querySelectorAll<HTMLElement>("[data-slot=ombra-thumbnail]");

        all[all.length - 1]?.click();
      });
    });

    expect(jump.missing).toBe(0);
    expect(jump.images).toBeLessThanOrEqual(14);
    await expect(thumbnails.last()).toHaveAttribute("data-active", "true");
    await expect(thumbnails.last()).toBeInViewport();
    expect(await strip.locator("img").count()).toBeLessThan(100);
  });
});
