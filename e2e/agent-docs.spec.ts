import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { photos } from "../apps/docs/app/spike/photos";
import { landscapes } from "../apps/docs/examples/landscapes";
import { photos as examplePhotos } from "../apps/docs/examples/photos";
import { listApiParts } from "../apps/docs/lib/item-surface.ts";

const root = join(import.meta.dirname, "..");
const origin = "https://www.useombra.dev";

const afterInstall =
  "After installing, read the files under the installed `ombra` directory before writing code.";

// SAFETY: registry.json is validated against shadcn's schema by `pnpm registry:validate` in CI;
// these fields are a subset of that schema.
const registry = JSON.parse(readFileSync(join(root, "registry.json"), "utf8")) as {
  items: {
    name: string;
    type: string;
    title: string;
    description: string;
    docs: string;
    files: { path: string }[];
  }[];
};

/** The lightbox and its helpers, each with an API page. The core has none: it installs with them. The docs examples install from theirs. */
const items = registry.items.filter(
  (item) => item.type !== "registry:example" && item.name !== "ombra-core",
);

const goals = {
  ombra: "Compose an Ombra lightbox from its parts in my React app.",
  "ombra-gallery": "Add an Ombra lightbox to my React app.",
  "ombra-album": "Add an Ombra album to my React app: one cover that opens every photo.",
  "ombra-bento": "Show my Ombra gallery as a bento with a +N overflow tile.",
  "ombra-mosaic": "Show my Ombra gallery as a justified mosaic.",
  "ombra-morph": "Use Ombra's morph helpers in my React app.",
  "ombra-zoom": "Add Ombra pinch and double-tap zoom to my React app.",
} as const;

function exampleSource(name: string): string {
  return readFileSync(join(root, "apps/docs/examples", `${name}.tsx`), "utf8").trim();
}

/** The composition examples: each page renders its file live and shows its source beside the demo. */
const compositions = [
  {
    path: "/docs/examples/minimal",
    title: "Minimal lightbox",
    file: "minimal-lightbox",
    next: "keyboard",
  },
  {
    path: "/docs/examples/full-gallery",
    title: "Full gallery",
    file: "full-gallery",
    next: "button",
  },
  { path: "/docs/examples/album", title: "Album", file: "album", next: "button" },
  {
    path: "/docs/examples/jsx-changes",
    title: "Changes in JSX",
    file: "jsx-changes",
    next: "button",
  },
  {
    path: "/docs/examples/controlled",
    title: "Controlled state",
    file: "controlled",
    next: "button",
    // The parent opens the viewer on the second photo from a button outside the lightbox.
    open: (page) => page.getByRole("button", { name: "Open ridge" }).click(),
    start: 1,
  },
  { path: "/docs/examples/video", title: "Video", file: "video-gallery", next: "button" },
  // One photo: there is no next one to go to.
  {
    path: "/docs/examples/single-image",
    title: "Single image",
    file: "single-image",
    next: "none",
  },
  {
    path: "/docs/examples/cropped-thumbnails",
    title: "Cropped thumbnails",
    file: "cropped-thumbnails",
    next: "button",
  },
  {
    path: "/docs/examples/bento-and-mosaic",
    title: "Bento and mosaic",
    file: "bento-and-mosaic",
    next: "button",
    // The "+8" tile opens the first of the eight photos without a tile.
    open: (page) => page.getByRole("button", { name: "Show 8 more landscapes" }).click(),
    start: 4,
  },
  {
    path: "/docs/examples/custom-chrome",
    title: "Custom chrome",
    file: "custom-chrome",
    next: "button",
  },
  {
    path: "/docs/examples/thumbnails-and-captions",
    title: "Thumbnails and captions",
    file: "thumbnails-and-captions",
    next: "thumbnail",
  },
  {
    path: "/docs/examples/load-more",
    title: "Load more",
    file: "load-more",
    next: "button",
    whileOpen: "load-more",
  },
  {
    path: "/docs/examples/live-feed",
    title: "Live feed",
    file: "live-feed",
    next: "button",
    whileOpen: "live-feed",
  },
  // The first message's viewer holds its three photos and none of the other messages'.
  {
    path: "/docs/examples/message-galleries",
    title: "Message galleries",
    file: "message-galleries",
    next: "button",
    slides: 3,
  },
  {
    path: "/docs/examples/endless-feed",
    title: "Endless feed",
    file: "endless-feed",
    next: "button",
    whileOpen: "endless-feed",
  },
  {
    path: "/docs/examples/reduced-motion",
    title: "Reduced motion",
    file: "reduced-motion",
    next: "button",
    // The second lightbox on the page, the one with the fade engine.
    region: "Photos, fade",
    engine: "fade",
  },
  // A button that is not a trigger opens the viewer on the first photo.
  {
    path: "/docs/examples/view-all-photos",
    title: "Open from another element",
    file: "view-all-photos",
    next: "button",
    open: (page) => page.getByRole("button", { name: "View all 12 photos" }).click(),
  },
  // The list selects the second photo, and the V shortcut opens the viewer on it and closes it.
  {
    path: "/docs/examples/outside-controls",
    title: "Outside controls",
    file: "outside-controls",
    next: "button",
    open: async (page) => {
      await page.getByRole("radio", { name: "ridge" }).check();
      await page.keyboard.press("v");
    },
    close: (page) => page.keyboard.press("v"),
    start: 1,
  },
  // Each photo is a URL: the viewer opens as an intercepted route and closes by going back.
  {
    path: "/docs/examples/modal-routes",
    title: "Next.js modal routes",
    file: "modal-routes",
    next: "button",
    // The docs page frames the routes, which run outside the docs layout.
    demo: "/examples/modal-routes",
  },
  {
    path: "/docs/examples/product-gallery",
    title: "Product gallery",
    file: "product-gallery",
    next: "button",
    // The other variant swaps the photos, so the viewer opens on its first one.
    variant: { label: "Peaks", first: "Snowy peaks under the Milky Way" },
  },
  {
    path: "/docs/examples/chat-attachments",
    title: "Chat attachments",
    file: "chat-attachments",
    next: "button",
  },
  { path: "/docs/examples/article", title: "Article", file: "article", next: "button" },
  { path: "/docs/examples/listing", title: "Listing", file: "listing", next: "button" },
  // The first post's viewer holds its three photos and none of the other posts'.
  {
    path: "/docs/examples/social-feed",
    title: "Social feed",
    file: "social-feed",
    next: "button",
    slides: 3,
  },
] as const satisfies readonly {
  path: string;
  title: string;
  file: string;
  next: "keyboard" | "button" | "thumbnail" | "none";
  /** Opens the viewer some other way than the first trigger. */
  open?: (page: Page) => Promise<void>;
  /** Closes the viewer some other way than Escape. */
  close?: (page: Page) => Promise<void>;
  /** The slide that opening starts on. */
  start?: number;
  /** The items change while the viewer is open, after it moved to the next photo. */
  whileOpen?: "load-more" | "live-feed" | "endless-feed";
  /** The region whose first trigger opens the viewer, when the page has more than one. */
  region?: string;
  /** The engine the opened viewer runs. */
  engine?: "fade";
  /** Routes the docs page frames: the open photo is in their URL, and opened directly it is a page. */
  demo?: string;
  /** A variant to choose before opening, and the photo the viewer then opens on. */
  variant?: { label: string; first: string };
  /** How many slides the opened viewer holds. */
  slides?: number;
}[];

/** The item that installs an example, such as `ombra-example-minimal`. */
function exampleItem(path: string): string {
  return `ombra-example-${path.slice("/docs/examples/".length)}`;
}

const guidePaths = [
  "/docs/introduction",
  "/docs/installation",
  "/docs/quick-start",
  "/docs/svelte",
  "/docs/vue",
  "/docs/solid",
  "/docs/web-components",
  "/docs/upgrading",
  "/docs/changelog",
  "/docs/anatomy",
  "/docs/api",
  "/docs/recipes",
  "/docs/playground",
  "/docs/state",
  "/docs/images",
  "/docs/large-galleries",
  "/docs/styling",
  "/docs/behaviour",
  "/docs/troubleshooting",
  "/docs/planned-examples",
  "/docs/examples",
  ...compositions.map((example) => example.path),
];

/** Waits until React has hydrated the first trigger, so a click opens the viewer. */
async function waitForHydratedTrigger(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const trigger = document.querySelector("[data-slot=ombra-trigger]");

        return trigger ? Object.keys(trigger).some((key) => key.startsWith("__reactProps")) : false;
      }),
    )
    .toBe(true);
}

function goalFor(name: string): string {
  switch (name) {
    case "ombra":
    case "ombra-gallery":
    case "ombra-album":
    case "ombra-bento":
    case "ombra-mosaic":
    case "ombra-morph":
    case "ombra-zoom":
      return goals[name];
    default:
      throw new Error(`No prompt goal for ${name}`);
  }
}

/** Whether the page scrolls sideways. */
/**
 * The open viewer's track: how many items it holds and the position of the active one. Far
 * slides render as spacers that carry their count (MAR-580), so positions are counted, not indexed.
 */
function trackItems(dialog: Locator): Promise<{ count: number; active: number }> {
  return dialog.locator("[data-slot=ombra-track]").evaluate((track) => {
    let count = 0;
    let active = -1;

    for (const part of track.querySelectorAll<HTMLElement>(
      "[data-slot=ombra-slide], [data-slot=ombra-slide-spacer]",
    )) {
      if (part.dataset.active === "true") active = count;

      count += part.dataset.slot === "ombra-slide" ? 1 : Number(part.dataset.slides);
    }

    return { count, active };
  });
}

function pageOverflows(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
}

async function promptText(page: Page): Promise<string> {
  return page.locator("[data-agent-prompt]").evaluate((node) => node.textContent ?? "");
}

test.describe("agent docs", () => {
  test("the home page links to the docs and shows a live gallery", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Read the docs" })).toHaveAttribute(
      "href",
      "/docs",
    );
    await expect(page.getByRole("link", { name: "React", exact: true })).toHaveAttribute(
      "href",
      "/docs/quick-start",
    );
    await expect(page.getByRole("link", { name: "Svelte", exact: true })).toHaveAttribute(
      "href",
      "/docs/svelte",
    );
    await expect(page.getByRole("link", { name: "Vue", exact: true })).toHaveAttribute(
      "href",
      "/docs/vue",
    );
    await expect(page.getByRole("link", { name: "Solid", exact: true })).toHaveAttribute(
      "href",
      "/docs/solid",
    );
    await expect(
      page.getByRole("link", { name: "Web Components (HTML and Astro)", exact: true }),
    ).toHaveAttribute("href", "/docs/web-components");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /React, Svelte, Vue, Solid, and Web Components \(HTML and Astro\)/,
    );
    await expect(
      page.getByRole("region", { name: "Try it" }).locator("[data-slot=ombra-trigger]").first(),
    ).toBeVisible();
  });

  test("llms.txt lists every docs page", async ({ request }) => {
    const response = await request.get("/llms.txt");

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/plain");

    const body = await response.text();

    expect(body).toContain(`${origin}/docs.md`);
    expect(body).toContain(afterInstall);

    for (const item of items) {
      expect(body).toContain(`${origin}/docs/${item.name}.md`);
      expect(body).toContain(item.description);
      expect(body).toContain(item.docs);
    }

    for (const path of guidePaths) expect(body).toContain(`${origin}${path}.md`);

    // Every example item has its docs page, which shows the command that installs it. An item
    // with no component, such as `ombra-example-photos`, is data the examples share.
    const examples = registry.items.filter(
      (entry) =>
        entry.type === "registry:example" && entry.files.some((file) => file.path.endsWith(".tsx")),
    );

    for (const item of examples) {
      const example = item.name.slice("ombra-example-".length);

      expect(body).toContain(`${origin}/docs/examples/${example}.md`);
    }
  });

  test("the docs index has a markdown version", async ({ page, request }) => {
    await page.goto("/docs");

    const list = page.getByRole("region", { name: "API reference" });
    const main = page.getByRole("main");

    for (const path of guidePaths) {
      await expect(main.locator(`a[href="${path}"]`)).not.toHaveCount(0);
    }

    for (const item of items) {
      await expect(list.getByRole("link", { name: item.title, exact: true })).toHaveAttribute(
        "href",
        `/docs/${item.name}`,
      );
    }

    const response = await request.get("/docs.md");

    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("text/markdown");

    const body = await response.text();

    expect(body.startsWith("# Ombra docs")).toBe(true);
    expect(body).not.toContain("<button");
    expect(body).not.toContain("<nav");

    for (const item of items) {
      expect(body).toContain(item.title);
      expect(body).toContain(item.description);
    }

    for (const path of guidePaths) expect(body).toContain(`${origin}${path}`);
  });

  test("the search opens a section, and the page links the pages around it", async ({ page }) => {
    await page.goto("/docs/introduction");

    const search = page.getByRole("dialog", { name: "Search docs" });

    // A press before hydration does nothing, so press until the dialog opens.
    await expect(async () => {
      await page.getByRole("button", { name: "Search docs" }).click();
      await expect(search).toBeVisible({ timeout: 1000 });
    }).toPass();

    await search.getByRole("combobox", { name: "Search docs" }).fill("opening from code");
    await search.getByRole("option", { name: /^Opening from code/ }).click();

    await expect(page).toHaveURL(/\/docs\/state#programmatic-open$/);
    await expect(search).toBeHidden();

    const pager = page.getByRole("navigation", { name: "Previous and next page" });

    await expect(pager.getByRole("link", { name: /^Previous/ })).toHaveAttribute(
      "href",
      "/docs/examples/social-feed",
    );
    await expect(pager.getByRole("link", { name: /^Next/ })).toHaveAttribute(
      "href",
      "/docs/images",
    );
  });

  for (const item of items) {
    test(`${item.name} copies a prompt generated from the registry and the example`, async ({
      page,
      browserName,
    }) => {
      const example = exampleSource(item.name);

      await page.goto(`/docs/${item.name}`);
      await expect(page.getByRole("heading", { level: 1, name: item.title })).toBeVisible();

      const prompt = await promptText(page);

      expect(prompt).toContain(goalFor(item.name));
      expect(prompt).toContain(`npx shadcn add ${origin}/r/${item.name}.json`);
      expect(prompt).toContain(afterInstall);
      expect(prompt).toContain(example);
      expect(prompt).toContain(item.docs);
      expect(prompt).toContain(`Docs: ${origin}/docs/${item.name}`);
      expect(prompt).toContain("Props:");

      expect(await pageOverflows(page)).toBe(false);

      const markdown = await page.request.get(`/docs/${item.name}.md`);

      expect(markdown.ok()).toBe(true);
      expect(markdown.headers()["content-type"]).toContain("text/markdown");

      const body = await markdown.text();

      expect(body.startsWith(`# ${item.title}`)).toBe(true);
      expect(body).toContain(item.description);
      expect(body).toContain(example);
      expect(body).toContain(item.docs);
      expect(body).toContain(prompt);
      expect(body).not.toContain("Copy prompt");

      if (browserName !== "chromium") return;

      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "Copy prompt" }).click();
      await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();

      const copied = await page.evaluate(() => navigator.clipboard.readText());

      expect(copied).toBe(prompt);
    });
  }

  test("the examples narrow to what you are building", async ({ page }) => {
    await page.goto("/docs/examples");

    const cards = page.getByRole("region", { name: "What are you building?" }).getByRole("link");
    const shop = page.getByRole("button", { name: "A shop" });

    const everything = await cards.count();

    expect(everything).toBeGreaterThanOrEqual(compositions.length);

    // A press before hydration does nothing, so press until it takes.
    await expect(async () => {
      await shop.click();
      await expect(shop).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
    }).toPass();

    await expect(cards.first()).toHaveAttribute("href", "/docs/examples/product-gallery");
    expect(await cards.count()).toBeLessThan(everything);
  });

  test("the quick start leads with prompts for a coding agent", async ({ page, browserName }) => {
    await page.goto("/docs/quick-start");

    const setup = page.getByRole("region", { name: "Setup prompt" });
    const prompts = page.locator("[data-agent-prompt]");

    // The prompts come before the demo and the steps by hand.
    await expect(page.locator("main section h2").first()).toHaveText("With your agent");
    await expect(prompts).toHaveCount(2);
    await expect(setup.getByRole("tab", { name: "React" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await pageOverflows(page)).toBe(false);

    const texts = await prompts.evaluateAll((nodes) => nodes.map((node) => node.textContent));
    const markdown = await (await page.request.get("/docs/quick-start.md")).text();

    expect(texts[0]).toContain(`pnpm dlx shadcn add ${origin}/r/ombra.json`);

    for (const text of texts) expect(markdown).toContain(`\`\`\`text\n${text}\n\`\`\``);

    if (browserName !== "chromium") return;

    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await setup.getByRole("button", { name: "Copy prompt" }).click();
    await expect(setup.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(texts[0]);
  });

  test("the install tabs copy the selected package manager's command", async ({
    page,
    browserName,
  }) => {
    await page.goto("/docs/ombra");

    const install = page.getByRole("region", { name: "Installation" });
    const command = `bunx --bun shadcn add ${origin}/r/ombra.json`;

    // Base UI keeps the outgoing panel mounted while it exits, so name the panel.
    await expect(install.getByRole("tabpanel", { name: "pnpm" })).toHaveText(
      `pnpm dlx shadcn add ${origin}/r/ombra.json`,
    );
    await install.getByRole("tab", { name: "bun" }).click();
    await expect(install.getByRole("tab", { name: "bun" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(install.getByRole("tabpanel", { name: "bun" })).toHaveText(command);

    if (browserName !== "chromium") return;

    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await install.getByRole("button", { name: "Copy code" }).click();
    await expect(install.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(command);
  });

  test("the installation page has a command for every registry item", async ({ page, request }) => {
    await page.goto("/docs/installation");

    // The sidebar and the narrow-screen menu both mark the page you are on.
    const current = page.locator("a[aria-current=page]");

    await expect(current).toHaveCount(2);

    for (const link of await current.all()) {
      await expect(link).toHaveAttribute("href", "/docs/installation");
    }

    const markdown = await (await request.get("/docs/installation.md")).text();

    for (const item of items) {
      const section = page.getByRole("region", { name: item.name, exact: true });

      await expect(section.getByRole("tabpanel", { name: "pnpm" })).toHaveText(
        `pnpm dlx shadcn add ${origin}/r/${item.name}.json`,
      );
      expect(markdown).toContain(`npx shadcn add ${origin}/r/${item.name}.json`);
    }
  });

  test("the props list shows each prop's type and default", async ({ page }) => {
    await page.goto("/docs/ombra");

    const morph = page
      .getByRole("region", { name: "Props" })
      .getByRole("listitem")
      .filter({
        has: page.getByText("morph", { exact: true }),
      });

    await expect(morph).toContainText('"flip" | "vt" | "fade"');
    await expect(morph).toContainText('Default"flip"');
  });

  test("the API reference has a section for every public part", async ({ page, request }) => {
    await page.goto("/docs/api");

    for (const part of listApiParts()) {
      await expect(
        page.getByRole("heading", { level: 3, name: part.name, exact: true }),
      ).toHaveCount(1);
    }

    expect(await pageOverflows(page)).toBe(false);

    const body = await (await request.get("/docs/api.md")).text();

    for (const part of listApiParts()) expect(body).toContain(`### ${part.name}\n`);
  });

  test("the gallery docs page opens a lightbox", async ({ page }) => {
    const first = photos[0];

    if (!first) throw new Error("The docs demo needs a photo.");

    await page.goto("/docs/ombra-gallery");
    await waitForHydratedTrigger(page);

    await page.locator("[data-slot=ombra-trigger]").first().click();
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveAttribute("data-phase", "open", {
      timeout: 10_000,
    });
    await expect(page.getByRole("dialog", { name: first.alt })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-slot=ombra-viewer]")).toHaveCount(0);
  });

  for (const example of compositions) {
    test(`the ${example.file} example opens, navigates and closes`, async ({ page }) => {
      const source = exampleSource(example.file);

      const item = exampleItem(example.path);
      const built = await page.request.get(`/r/${item}.json`);

      expect(built.ok(), item).toBe(true);
      expect((await built.json()).files[0].content.trim()).toBe(source);

      await page.goto(example.path);
      await expect(page.getByRole("heading", { level: 1, name: example.title })).toBeVisible();
      // The demo's Code view is the one place the page shows the files.
      await expect(page.getByRole("heading", { name: "Source" })).toHaveCount(0);
      await expect(
        page.getByRole("region", { name: "Install" }).getByRole("tabpanel", { name: "pnpm" }),
      ).toHaveText(`pnpm dlx shadcn add ${origin}/r/${item}.json`);

      // The demo's frame switches to its files from the keyboard, and fits a 375 px screen.
      const frame = page.getByRole("region", { name: "Demo" });
      const preview = frame.getByRole("tab", { name: "Preview" });
      const viewport = page.viewportSize();

      await expect(preview).toHaveAttribute("aria-selected", "true");
      await page.setViewportSize({ width: 375, height: viewport?.height ?? 812 });
      await preview.focus();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Enter");
      await expect(frame.getByRole("tab", { name: "Code" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(frame.getByRole("tabpanel", { name: "Code" }).locator("pre").first()).toHaveText(
        source,
      );
      expect(await pageOverflows(page)).toBe(false);
      await preview.click();
      await expect(preview).toHaveAttribute("aria-selected", "true");
      expect(await pageOverflows(page)).toBe(false);

      if (viewport) await page.setViewportSize(viewport);

      if ("demo" in example) await page.goto(example.demo);

      await waitForHydratedTrigger(page);

      if ("variant" in example) {
        await page.getByRole("radio", { name: example.variant.label }).check();
      }

      if ("open" in example) await example.open(page);
      else if ("region" in example) {
        await page
          .getByRole("region", { name: example.region })
          .locator("[data-slot=ombra-trigger]")
          .first()
          .click();
      } else await page.locator("[data-slot=ombra-trigger]").first().click();

      // The gallery recipe renames its content slot, so find the viewer by its role.
      const content = page.getByRole("dialog");
      const activeSlide = content.locator("[data-slot=ombra-slide][data-active=true]");
      const items = () => trackItems(content);

      await expect(content).toHaveAttribute("data-phase", "open", { timeout: 10_000 });

      if ("engine" in example) await expect(content).toHaveAttribute("data-engine", example.engine);

      const start = "start" in example ? example.start : 0;

      await expect.poll(async () => (await items()).active).toBe(start);

      if ("variant" in example) await expect(content).toHaveAccessibleName(example.variant.first);

      if ("slides" in example)
        await expect.poll(async () => (await items()).count).toBe(example.slides);

      if (example.next === "none") {
        await expect.poll(async () => (await items()).count).toBe(1);
        await expect(content.getByRole("button", { name: "Next photo" })).toHaveCount(0);
      } else {
        const strip = content.getByRole("navigation", { name: "Thumbnails" });

        if (example.next === "button") {
          await page.getByRole("button", { name: "Next photo" }).click();
        } else if (example.next === "thumbnail") {
          await strip
            .getByRole("button")
            .nth(start + 1)
            .click();
        } else {
          await page.keyboard.press("ArrowRight");
        }

        await expect.poll(async () => (await items()).active).toBe(start + 1);

        if ("demo" in example) {
          await expect(page).toHaveURL(`${example.demo}/photo/${examplePhotos[start + 1]!.id}`);
        }

        // The caption follows the photo on screen.
        if (example.next === "thumbnail") {
          await expect(content.locator("[data-slot=ombra-caption]")).toHaveText(
            landscapes[start + 1]!.caption,
          );
        }
      }

      if ("whileOpen" in example && example.whileOpen === "load-more") {
        // The last loaded photo asks for the next page, and its slides join the open viewer.
        await page.keyboard.press("End");
        await expect.poll(items).toEqual({ count: 8, active: 3 });
        await page.getByRole("button", { name: "Next photo" }).click();
        await expect.poll(async () => (await items()).active).toBe(4);
      } else if ("whileOpen" in example && example.whileOpen === "endless-feed") {
        const image = activeSlide.getByRole("img");

        // Three photos before the last, the viewer fetches the next page. The page may have
        // loaded more of its own as its end scrolled into view, so the counts are relative.
        await page.keyboard.press("End");
        const atEnd = await items();
        await expect
          .poll(async () => (await items()).count)
          .toBeGreaterThanOrEqual(atEnd.count + 8);

        // Newer photos join before the one on screen, which stays.
        const alt = await image.getAttribute("alt");
        const before = await items();
        await page.getByRole("button", { name: "Load newer photos" }).click();
        await expect.poll(items).toEqual({ count: before.count + 2, active: before.active + 2 });
        await expect(image).toHaveAttribute("alt", alt ?? "");
      } else if ("whileOpen" in example && example.whileOpen === "live-feed") {
        const counter = content.locator("[data-slot=ombra-counter]");
        const second = landscapes[1]!;

        // Reversed, the feed moves the photo on screen near the end; the viewer stays on it.
        await page.getByRole("button", { name: "Show oldest first" }).click();
        await expect.poll(async () => (await items()).active).toBe(10);
        await expect(activeSlide.getByRole("img")).toHaveAttribute("alt", second.alt);
        await expect(counter).toHaveText("11 / 12");

        // Removed, it hands over to the next photo: the newest, now last.
        await page.getByRole("button", { name: "Remove photo" }).click();
        await expect.poll(items).toEqual({ count: 11, active: 10 });
        await expect(activeSlide.getByRole("img")).toHaveAttribute("alt", landscapes[0]!.alt);
        await expect(counter).toHaveText("11 / 11");
      }

      if ("close" in example) await example.close(page);
      else await page.keyboard.press("Escape");

      await expect(content).toHaveCount(0);

      if ("demo" in example) {
        await expect(page).toHaveURL(example.demo);
        await page.goto(`${example.demo}/photo/${examplePhotos[0]!.id}`);
        await expect(page.getByRole("link", { name: "All photos" })).toBeVisible();
        await expect(page.getByRole("dialog")).toHaveCount(0);
      }

      // The server closes a connection left idle while the page was driven, and a request sent on it
      // at that moment is reset. That is the only error `maxRetries` tries again.
      const markdown = await page.request.get(`${example.path}.md`, { maxRetries: 2 });

      expect(markdown.ok()).toBe(true);
      expect(markdown.headers()["content-type"]).toContain("text/markdown");

      const body = await markdown.text();

      expect(body.startsWith(`# ${example.title}`)).toBe(true);
      expect(body).toContain(source);
      expect(body).toContain(`npx shadcn add ${origin}/r/${item}.json`);
    });
  }
});
