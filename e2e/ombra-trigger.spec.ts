import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { photos } from "../apps/docs/app/spike/photos";

const [road, ridge, third, fourth, fifth, late] = photos;

if (!road || !ridge || !third || !fourth || !fifth || !late) {
  throw new Error("The bench needs six photos.");
}

const dialog = (page: Page) => page.getByRole("dialog", { name: "Composed photos" });

/** By attribute, not role: a modal dialog hides the page's triggers from the accessibility tree. */
const trigger = (page: Page, name: string) =>
  page.locator(
    `[data-slot=ombra-trigger][aria-label="${name}"], [data-slot=ombra-trigger]:has(img[alt="${name}"])`,
  );

async function readout(page: Page, key: "open-asks" | "active-asks" | "clicks") {
  const value = await page.getByTestId("readout").getAttribute(`data-${key}`);

  // SAFETY: the bench writes these attributes with JSON.stringify of an array.
  return JSON.parse(value ?? "[]") as unknown[];
}

/** Base UI owns the disclosure attributes: the expanded trigger controls the rendered dialog. */
async function expectOwner(page: Page, owner: Locator) {
  const id = await dialog(page).getAttribute("id");

  expect(id).toBeTruthy();
  await expect(owner).toHaveAttribute("aria-expanded", "true");
  await expect(owner).toHaveAttribute("aria-controls", id ?? "");
  await expect(page.locator("[data-slot=ombra-trigger][aria-expanded=true]")).toHaveCount(1);
}

async function activate(page: Page, target: Locator, how: "click" | "tap" | "Enter" | "Space") {
  if (how === "click") return target.click();

  if (how === "tap") return target.tap();

  await target.focus();
  // Wait for focus before typing, so the key reaches the trigger and not the page.
  await expect(target).toBeFocused();
  await page.keyboard.press(how === "Space" ? " " : "Enter");
}

async function close(page: Page) {
  await dialog(page).getByRole("button", { name: "Close composed photos" }).click();
  await expect(dialog(page)).toHaveCount(0);
}

test.describe("OmbraTrigger", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/spike/trigger");
    // The triggers register in a layout effect after hydration.
    await expect(trigger(page, road.alt)).toHaveAttribute("aria-expanded", "false");
  });

  test("Base UI supplies the disclosure semantics for every trigger", async ({ page }) => {
    const all = page.locator("[data-slot=ombra-trigger]");

    await expect(all).toHaveCount(5);

    for (const element of await all.all()) {
      await expect(element).toHaveAttribute("aria-haspopup", "dialog");
      await expect(element).toHaveAttribute("aria-expanded", "false");
      await expect(element).toHaveAttribute("id", /.+/);
    }

    await trigger(page, ridge.alt).click();
    await expect(dialog(page)).toBeVisible();
    await expectOwner(page, trigger(page, ridge.alt));
    await expect(trigger(page, ridge.alt)).toHaveAttribute("data-popup-open", "");
  });

  for (const how of ["click", "tap", "Enter", "Space"] as const) {
    test(`${how} opens the trigger's own item once`, async ({ page, hasTouch }) => {
      test.skip(how === "tap" && !hasTouch, "Taps need a touch device.");

      await activate(page, trigger(page, third.alt), how);
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page).getByTestId("active")).toHaveText(third.id);
      await expect.poll(() => readout(page, "open-asks")).toEqual([true]);
      await expect.poll(() => readout(page, "active-asks")).toEqual([third.id]);
      await expectOwner(page, trigger(page, third.alt));
    });
  }

  test("ownership and focus return follow the current item", async ({ page }) => {
    await trigger(page, road.alt).click();
    await expectOwner(page, trigger(page, road.alt));

    await dialog(page).getByRole("button", { name: "Next item" }).click();
    await expect(dialog(page).getByTestId("active")).toHaveText(ridge.id);
    await expectOwner(page, trigger(page, ridge.alt));
    await expect(trigger(page, road.alt)).toHaveAttribute("aria-expanded", "false");

    await close(page);
    await expect(trigger(page, ridge.alt)).toBeFocused();
    await expect(page.locator("[data-slot=ombra-trigger][aria-expanded=true]")).toHaveCount(0);
  });

  test("inside another modal dialog, the viewer stacks, closes alone and returns focus", async ({
    page,
  }) => {
    const errors: string[] = [];

    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    const opener = page.getByRole("button", { name: "Open photo sheet" });
    const sheet = page.getByRole("dialog", { name: "Photo sheet" });
    const photos = page.getByRole("dialog", { name: "Sheet photos" });
    // By test id: the open viewer hides the sheet from the accessibility tree.
    const inner = page.getByTestId("photo-sheet").locator("[data-slot=ombra-trigger]").first();

    // Base UI locks with overflow on <html> or <body>; its attribute shows only with inset scrollbars.
    const locked = () =>
      page.evaluate(() =>
        [document.documentElement, document.body].some((node) =>
          /hidden|clip/.test(getComputedStyle(node).overflowY),
        ),
      );

    await opener.click();
    await inner.click();
    await expect(photos.getByRole("button", { name: "Close sheet photos" })).toBeFocused();
    await expect.poll(locked).toBe(true);
    // The viewer covers the sheet: a point on the sheet's trigger hits the viewer.
    expect(
      await inner.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);

        return hit?.closest("[data-slot=ombra-portal]") !== null;
      }),
    ).toBe(true);

    await page.keyboard.press("Escape");
    await expect(photos).toHaveCount(0);
    await expect(sheet).toBeVisible();
    await expect(inner).toBeFocused();

    await inner.click();
    await page.locator("[data-slot=ombra-backdrop]").click({ position: { x: 5, y: 5 } });
    await expect(photos).toHaveCount(0);
    await expect(sheet).toBeVisible();
    await expect(inner).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect.poll(locked).toBe(false);
    expect(errors).toEqual([]);
  });
});

declare global {
  interface Window {
    ombraFlights?: number;
  }
}
