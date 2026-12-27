import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { photos } from "../apps/docs/app/spike/photos";

// MAR-143: the album recipe composes the gallery's public parts differently, in JSX only. One
// cover opens the album, the controls sit in its header, photos render through `<picture>`,
// and it has no thumbnail strip and no zoom.

const album = photos.slice(0, 5);
const [first, second, third] = album;

if (!first || !second || !third) throw new Error("The bench needs three photos.");

const viewer = (page: Page) => page.locator("[data-slot=ombra-album]");
const cover = (page: Page) => page.locator("[data-slot=ombra-trigger]");
const activeSlide = (page: Page) => page.locator("[data-slot=ombra-slide][data-active=true]");

async function hydrated(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const trigger = document.querySelector("[data-slot=ombra-trigger]");

        return trigger ? Object.keys(trigger).some((key) => key.startsWith("__reactProps")) : false;
      }),
    )
    .toBe(true);
}

test.describe("album recipe", () => {
  test("one cover opens the whole album with a FLIP morph", async ({ page }) => {
    await page.goto("/spike/album");
    await hydrated(page);
    await expect(cover(page)).toHaveCount(1);

    await cover(page).click();
    await expect(viewer(page)).toHaveAttribute("data-engine", "flip");
    await expect(viewer(page)).toHaveAttribute("data-phase", "open", { timeout: 10_000 });
    await expect(page.getByRole("dialog", { name: "Coast and city" })).toBeVisible();
    await expect(page.locator("[data-slot=ombra-counter]")).toHaveText(`1 of ${album.length}`);
    await expect(page.locator("[data-slot=ombra-slide]")).toHaveCount(album.length);
    await expect(activeSlide(page)).toHaveAttribute("aria-label", first.alt);
  });
});

/**
 * Every element of each recipe on the page as text: its tag, attributes and box, relative to the
 * recipe. React and UI SDK add their own IDs and dialog attributes to the triggers, so only those
 * Ombra sets are here, and any inline style.
 *
 * An Ombra custom element counts as the `<div>` it stands for, and not at all when it has no box of
 * its own, as around a button.
 */
function recipeLayouts(page: Page) {
  return page.locator("main section[data-testid]").evaluateAll((sections) => {
    const names = [
      "data-slot",
      "data-tiles",
      "data-overflow",
      "aria-label",
      "alt",
      "sizes",
      "style",
    ];

    const custom = (element: Element) => element.localName.startsWith("ombra-");

    return sections.map((section) => {
      const origin = section.getBoundingClientRect();

      return {
        recipe: section.getAttribute("data-testid"),
        // The Svelte layer keeps a hidden, empty element for its portal.
        elements: Array.from(section.querySelectorAll(":not([hidden], [hidden] *)"))
          .filter((element) => !custom(element) || getComputedStyle(element).display !== "contents")
          .map((element) =>
            [
              custom(element) ? "div" : element.localName,
              [...element.classList]
                .filter((name) => !custom(element) || name !== "block")
                .toSorted()
                .join(" "),
              ...names.map((name) => `${name}=${element.getAttribute(name)}`),
              // `<picture>` has no box of its own.
              ...Array.from(element.getClientRects(), ({ x, y, width, height }) =>
                [x - origin.x, y - origin.y, width, height].map(Math.round).join(" "),
              ),
            ].join(" | "),
          ),
      };
    });
  });
}

// MAR-744, MAR-774, MAR-359, MAR-358: the projects cover the phone and desktop widths.
for (const { name, url } of [
  { name: "Svelte", url: "/spike/svelte?bench=recipes" },
  { name: "Vue", url: "/spike/vue?bench=recipes" },
  { name: "Web Components", url: "/spike/web?bench=recipes" },
  { name: "Solid", url: "/spike/solid?bench=recipes" },
]) {
  test(`the ${name} recipes render the React recipes' layout, with no inline styles, and open`, async ({
    page,
  }) => {
    const recipes = ["masonry", "squares", "bento", "mosaic", "album"];

    await page.goto("/spike/recipes");
    await expect(cover(page).last()).toBeVisible();

    const react = await recipeLayouts(page);

    await page.goto(url);
    await expect(cover(page).last()).toBeVisible();

    const port = await recipeLayouts(page);

    expect(react.map(({ recipe }) => recipe)).toEqual(recipes);
    expect(port).toEqual(react);
    expect(JSON.stringify(port)).not.toMatch(/style=(?!null)/);

    // The bento shows four of its eight photos, so its "+4" tile opens the fifth.
    await page.getByTestId("bento").getByRole("button", { name: "4 more photos" }).click();
    await expect(page.locator("[data-slot=ombra-counter]")).toHaveText("5 / 8");
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    await cover(page).last().click();
    await expect(page.getByRole("dialog", { name: "Coast and city" })).toBeVisible();
    await expect(viewer(page)).toHaveAttribute("data-phase", "open");
  });
}
