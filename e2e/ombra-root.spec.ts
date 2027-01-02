import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import type { HarnessAction } from "../apps/docs/app/spike/root/harness-actions";
import { photos } from "../apps/docs/app/spike/photos";
import { nuxtPort, solidPort, svelteKitPort } from "./server-port";

const items = photos.slice(0, 5);

function photo(at: number) {
  const item = items[at];

  if (!item) throw new Error(`The bench has no photo ${at}.`);

  return item;
}

const [first, second, third, fourth, fifth] = [0, 1, 2, 3, 4].map(photo);

declare global {
  interface Window {
    /** Nuxt's own handle on its app. */
    useNuxtApp?: () => { isHydrating?: boolean };
    vtProbe?: { transitions: number; running: boolean; phases: string[] };
    slideMotion?: { lefts: number[]; sampling: boolean };
  }
}

const viewer = (page: Page) => page.locator("[data-slot=ombra-viewer]");

async function harness(page: Page, action: HarnessAction) {
  // The bench installs its handle after hydration, which can land after the load event.
  await page.waitForFunction(() => window.ombraHarness !== undefined);
  await page.evaluate((next) => window.ombraHarness?.dispatch(next), action);
}

async function openFrom(page: Page, section: string, alt: string) {
  await page.getByTestId(section).getByRole("button", { name: alt, exact: true }).click();
  await expect(viewer(page)).toHaveAttribute("data-phase", "open");
}

/** The viewer's accessible title is the active photo's alt text. */
async function expectActive(page: Page, alt: string, position: string) {
  await expect(viewer(page).getByRole("heading")).toHaveText(alt);
  await expect(viewer(page).locator("[data-slot=ombra-counter]")).toHaveText(position);
  // The active slide sits centred in the track, not just marked active.
  await expect
    .poll(() =>
      viewer(page)
        .locator("[data-slot=ombra-slide][data-active=true]")
        .evaluate((slide) => {
          const track = slide.closest("[data-slot=ombra-track]")!.getBoundingClientRect();
          const box = slide.getBoundingClientRect();

          return Math.abs(box.left + box.width / 2 - (track.left + track.width / 2));
        }),
    )
    .toBeLessThan(2);
}

/**
 * How the active photo's slide moves on screen while `act` runs, in slides, sampled each frame:
 * `back`, its largest move to the right between two frames, and `travel`, the furthest it gets
 * from where it started. Neither depends on the frame rate, unlike the size of a step: a glide to
 * the next photo only moves the slide left, by one slide in all, however few frames it paints.
 */
async function slideMotion(page: Page, act: () => Promise<void>) {
  await page.evaluate(() => {
    const slide = document.querySelector("[data-slot=ombra-slide][data-active=true]")!;
    const motion: NonNullable<Window["slideMotion"]> = { lefts: [], sampling: true };

    const sample = () => {
      motion.lefts.push(slide.getBoundingClientRect().left);

      if (motion.sampling) requestAnimationFrame(sample);
    };

    window.slideMotion = motion;
    sample();
  });

  await act();
  await page.waitForTimeout(800);

  return page.evaluate(() => {
    const motion = window.slideMotion!;
    const [from, to] = document.querySelectorAll("[data-slot=ombra-slide]");
    const pitch = to!.getBoundingClientRect().left - from!.getBoundingClientRect().left;
    const start = motion.lefts[0]!;
    let back = 0;
    let travel = 0;

    motion.sampling = false;
    motion.lefts.reduce((last, left) => {
      back = Math.max(back, left - last);
      travel = Math.max(travel, Math.abs(left - start));

      return left;
    });

    return { back: back / pitch, travel: travel / pitch };
  });
}

async function asks(page: Page, readout: string, kind: "open" | "active") {
  const value = await page.getByTestId(readout).getAttribute(`data-${kind}-asks`);

  // SAFETY: the bench writes these attributes with JSON.stringify of an array.
  return JSON.parse(value ?? "[]") as unknown[];
}

// The same parents and test IDs around the React, Svelte (MAR-743), Vue (MAR-773) and Solid
// (MAR-358) roots, and around the custom elements (MAR-359).
const benches = [
  { name: "React", url: "/spike/root" },
  { name: "Svelte", url: "/spike/svelte?bench=root" },
  { name: "Vue", url: "/spike/vue?bench=root" },
  { name: "Web Components", url: "/spike/web?bench=root" },
  { name: "Solid", url: "/spike/solid?bench=root" },
] as const;

for (const { name, url } of benches) {
  test.describe(`OmbraRoot (${name})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(url);
    });

    test("uncontrolled: a trigger opens its own item and reports it", async ({ page }) => {
      await openFrom(page, "free", fourth.alt);
      await expectActive(page, fourth.alt, "4 / 5");

      expect(await asks(page, "free-readout", "open")).toEqual([true]);
      expect(await asks(page, "free-readout", "active")).toEqual([fourth.id]);

      await page.keyboard.press("ArrowRight");
      await expectActive(page, fifth.alt, "5 / 5");
      await expect.poll(() => asks(page, "free-readout", "active")).toContain(fifth.id);

      await page.keyboard.press("Escape");
      await expect(viewer(page)).toHaveCount(0);
      expect(await asks(page, "free-readout", "open")).toEqual([true, false]);
    });

    test("removing the active item selects a neighbour, and closes when none remain", async ({
      page,
    }) => {
      await openFrom(page, "free", third.alt);

      await harness(page, { type: "item-removed", section: "free", itemId: third.id });
      await expectActive(page, fourth.alt, "3 / 4");

      await harness(page, { type: "item-removed", section: "free", itemId: fifth.id });
      await harness(page, { type: "item-removed", section: "free", itemId: fourth.id });
      await expectActive(page, second.alt, "2 / 2");

      await harness(page, { type: "items-cleared", section: "free" });
      await expect(viewer(page)).toHaveCount(0);
    });

    test("photos added around the one on screen, or rebuilt, never move or replace it", async ({
      page,
    }) => {
      await openFrom(page, "free", third.alt);
      await expectActive(page, third.alt, "3 / 5");

      const atRest = await slideMotion(page, async () => {
        await harness(page, { type: "items-added", section: "free", at: "start", count: 2 });
        await harness(page, { type: "items-added", section: "free", at: "end", count: 2 });
      });

      expect(atRest.travel).toBeLessThan(0.01);
      await expectActive(page, third.alt, "5 / 9");

      // Mid-swipe: photos arrive while the track still glides to the next one (MAR-582). The page is
      // busy just before, and WebKit scrolls on meanwhile, past half a slide with no event (MAR-702).
      const midGlide = await slideMotion(page, async () => {
        await viewer(page)
          .locator("[data-slot=ombra-track]")
          .evaluate((track) => {
            const addPhotos = () => {
              const start = performance.now();

              while (performance.now() - start < 120);

              window.ombraHarness?.dispatch({
                type: "items-added",
                section: "free",
                at: "start",
                count: 2,
              });
            };

            track.addEventListener("scroll", addPhotos, { once: true });
          });
        await page.keyboard.press("ArrowRight");
      });

      expect(midGlide.back).toBeLessThan(0.05);
      expect(midGlide.travel).toBeLessThan(1.05);
      await expectActive(page, fourth.alt, "8 / 11");

      // The same photos in new objects keep their elements, so nothing on screen loads again.
      const image = await viewer(page)
        .locator("[data-slot=ombra-slide][data-active=true] img")
        .elementHandle();

      await harness(page, { type: "items-rebuilt", section: "free" });
      await expectActive(page, fourth.alt, "8 / 11");
      expect(await image?.evaluate((element) => element.isConnected)).toBe(true);
    });

    test("controlled: a refused open leaves the viewer closed", async ({ page }) => {
      await harness(page, { type: "policy-changed", allowOpen: false });
      await page.getByTestId("controlled").getByRole("button", { name: third.alt }).click();

      await expect.poll(() => asks(page, "controlled-readout", "open")).toEqual([true]);
      await expect(page.getByTestId("controlled-readout")).toHaveAttribute("data-open", "false");
      await expect(viewer(page)).toHaveCount(0);

      // Nothing was left pending: allowing it later does not open by itself.
      await harness(page, { type: "policy-changed", allowOpen: true });
      await expect(viewer(page)).toHaveCount(0);

      await openFrom(page, "controlled", third.alt);
      await expectActive(page, third.alt, "3 / 5");
    });

    test("controlled: the parent opens, navigates, and closes the viewer", async ({ page }) => {
      await harness(page, { type: "parent-opened", activeId: fourth.id });
      await expect(viewer(page)).toHaveAttribute("data-phase", "open");
      await expectActive(page, fourth.alt, "4 / 5");

      await harness(page, { type: "parent-selected", activeId: first.id });
      await expectActive(page, first.alt, "1 / 5");

      // A second choice while the track still glides to the first one turns it around.
      await harness(page, { type: "parent-selected", activeId: fifth.id });
      await harness(page, { type: "parent-selected", activeId: third.id });
      await expectActive(page, third.alt, "3 / 5");

      await harness(page, { type: "parent-closed" });
      await expect(viewer(page)).toHaveCount(0);
    });

    test("a parent that answers later keeps the photo a swipe landed on", async ({ page }) => {
      await openFrom(page, "active-only", first.alt);

      // Two instant moves, like quick flicks, settle before the parent's answers land, and the
      // first answer arrives while the second is still owed (MAR-33).
      const lowest = await viewer(page)
        .locator("[data-slot=ombra-track]")
        .evaluate(async (track) => {
          const [from, to] = track.querySelectorAll("[data-slot=ombra-slide]");
          const step = to!.getBoundingClientRect().left - from!.getBoundingClientRect().left;

          const frames = async (ms: number, sample: () => void) => {
            const start = performance.now();

            while (performance.now() - start < ms) {
              await new Promise(requestAnimationFrame);
              sample();
            }
          };

          let least = 2;

          track.scrollTo({ left: step, behavior: "instant" });
          await frames(100, () => {});
          track.scrollTo({ left: 2 * step, behavior: "instant" });
          await frames(700, () => {
            least = Math.min(least, track.scrollLeft / step);
          });

          return least;
        });

      expect(lowest).toBeGreaterThan(1.95);
      await expect(page.getByTestId("active-only-readout")).toHaveAttribute(
        "data-active",
        third.id,
      );
      await expectActive(page, third.alt, "3 / 5");
    });

    test("history: Back closes the viewer, and a linked photo opens on itself", async ({
      page,
    }) => {
      test.skip(name !== "React" && name !== "Svelte", "OmbraHistory is a React and Svelte part");

      await openFrom(page, "history", second.alt);
      await expect(page).toHaveURL(new RegExp(`[?&]photo=${second.id}$`));

      const entries = await page.evaluate(() => window.history.length);

      // Moving to another photo rewrites the entry rather than adding one.
      await page.keyboard.press("ArrowRight");
      await expectActive(page, third.alt, "3 / 5");
      await expect(page).toHaveURL(new RegExp(`[?&]photo=${third.id}$`));
      expect(await page.evaluate(() => window.history.length)).toBe(entries);

      await page.goBack();
      await expect(viewer(page)).toHaveCount(0);
      await expect(page).toHaveURL(url);
      await expect(
        page.getByTestId("history").getByRole("button", { name: third.alt, exact: true }),
      ).toBeFocused();

      // A shared link opens on its photo in place, and a close removes the photo from the URL.
      await page.goto(`${url}${url.includes("?") ? "&" : "?"}photo=${fourth.id}`);
      await expect(viewer(page)).toHaveAttribute("data-phase", "open");
      await expectActive(page, fourth.alt, "4 / 5");

      // The page's own entry is the viewer's: browsers skip one a page adds before any input.
      expect(await page.evaluate(() => window.history.state?.ombra)).toMatchObject({
        itemId: fourth.id,
        inPlace: true,
      });

      const linked = await page.evaluate(() => window.history.length);

      await page.keyboard.press("Escape");
      await expect(viewer(page)).toHaveCount(0);
      await expect(page).toHaveURL(url);
      expect(await page.evaluate(() => window.history.length)).toBe(linked);
    });

    test("several roots on one page keep their own state", async ({ page }) => {
      await openFrom(page, "free", fifth.alt);
      await expect(viewer(page)).toHaveCount(1);
      await expect(page.getByTestId("controlled-readout")).toHaveAttribute("data-open", "false");
      expect(await asks(page, "controlled-readout", "open")).toEqual([]);

      await page.keyboard.press("Escape");
      await expect(viewer(page)).toHaveCount(0);

      // The same photo IDs in the other root open their own viewer, on their own item.
      await openFrom(page, "controlled", fifth.alt);
      await expectActive(page, fifth.alt, "5 / 5");
      expect(await asks(page, "free-readout", "open")).toEqual([true, false]);
    });

    test("a trigger's payload picks its gallery, and the feed never renders again", async ({
      page,
    }) => {
      // Only React components render again. The other benches count nothing.
      const counts = name === "React";
      const renders = () => page.evaluate(() => ({ ...window.ombraRenders }));
      const others = [first.id, second.id, fifth.id];

      if (counts) {
        await page.waitForFunction(() => window.ombraRenders?.["row:m2"] !== undefined);
      }

      const before = await renders();

      // The second message holds the third to fifth photos: its gallery has three.
      await openFrom(page, "payload", third.alt);
      await expectActive(page, third.alt, "1 / 3");
      const opened = await renders();

      await page.keyboard.press("ArrowRight");
      await expectActive(page, fourth.alt, "2 / 3");
      const swiped = await renders();

      await page.keyboard.press("Escape");
      await expect(viewer(page)).toHaveCount(0);
      await expect(
        page.getByTestId("payload").getByRole("button", { name: fourth.alt, exact: true }),
      ).toBeFocused();
      const closed = await renders();

      if (counts) {
        // The rows never render again, and a swipe renders only the triggers whose
        // `aria-expanded` changes. Base UI hands every trigger new props once as the dialog
        // opens and once as it closes.
        expect(closed["row:m1"]).toBe(before["row:m1"]);
        expect(closed["row:m2"]).toBe(before["row:m2"]);

        for (const key of others) {
          expect(swiped[key], key).toBe(opened[key]);
          expect(closed[key]! - before[key]!, key).toBeLessThanOrEqual(2);
        }
      }

      // Another message's second photo opens on itself, and is the last item reported: the
      // switch of gallery is not a removal that hands over to the first photo.
      await openFrom(page, "payload", second.alt);
      await expectActive(page, second.alt, "2 / 2");
      expect((await page.evaluate(() => window.ombraActiveAsks))?.at(-1)).toBe(second.id);

      // Back to the first message: its first photo is reported too, though the switch made it
      // the default.
      await page.keyboard.press("Escape");
      await expect(viewer(page)).toHaveCount(0);
      await openFrom(page, "payload", third.alt);
      expect((await page.evaluate(() => window.ombraActiveAsks))?.at(-1)).toBe(third.id);
    });
  });
}

// Svelte and Solid put the portal in the body as the gallery hydrates.
const portalInBody = async (page: Page) => {
  const portal = page.locator("body > [data-slot=ombra-portal]").first();

  await portal.waitFor({ state: "attached" });
};

const servers = [
  { name: "SvelteKit", port: svelteKitPort, hydrated: portalInBody },
  { name: "Solid", port: solidPort, hydrated: portalInBody },
  {
    name: "Nuxt",
    port: nuxtPort,
    hydrated: async (page: Page) => {
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false);
    },
  },
];

// `apps/sveltekit`, `apps/nuxt` and `apps/solid` are development builds, so the warnings of Svelte,
// Vue, Solid and UI SDK reach the console.
for (const { name, port, hydrated } of servers) {
  test(`${name} renders the galleries on the server and hydrates them quietly`, async ({
    page,
    request,
    baseURL,
  }) => {
    const origin = new URL(baseURL ?? "");

    origin.port = String(port(Number(origin.port)));

    const logged: string[] = [];

    page.on("console", (message) => {
      // Vue says this on any page that uses `<Suspense>`, as Nuxt's own root does.
      if (!message.text().startsWith("<Suspense> is an experimental")) logged.push(message.text());
    });
    page.on("pageerror", (error) => logged.push(String(error)));

    await test.step("the first press after hydration opens the viewer", async () => {
      const html = await (await request.get(`${origin}`)).text();

      expect(html).toContain(`src="${first.thumbSrc}"`);

      await page.goto(`${origin}`);
      await hydrated(page);
      await openFrom(page, "masonry", first.alt);
    });

    await test.step("a gallery that starts open", async () => {
      const response = await page.goto(`${origin}open`);

      expect(await response?.text()).toContain(`src="${third.thumbSrc}"`);
      await expect(viewer(page)).toHaveAttribute("data-phase", "open");
      await expect(viewer(page).getByRole("heading")).toHaveText(third.alt);
    });

    if (name === "SvelteKit") {
      await test.step("a linked photo opens on itself, and Back leaves the page", async () => {
        await page.goto(`${origin}?photo=${fourth.id}`);
        await hydrated(page);
        await expect(viewer(page)).toHaveAttribute("data-phase", "open");
        await expect(viewer(page).getByRole("heading")).toHaveText(fourth.alt);

        await page.keyboard.press("Escape");
        await expect(viewer(page)).toHaveCount(0);
        await expect(page).toHaveURL(String(origin));
      });
    }

    expect(logged).toEqual([]);
  });
}
