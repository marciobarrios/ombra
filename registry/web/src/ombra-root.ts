import type { RootItemIds } from "@useombra/core/gallery-root";
import { isOpening } from "@useombra/core/gallery-state";
import type { Phase } from "@useombra/core/gallery-state";
import type { RevealResult } from "@useombra/core/reveal-wait";
import { parseMorphEngine } from "@useombra/core/types";

import { createGallery } from "./gallery";
import type { Gallery, GalleryProps } from "./gallery";
import { PageElement, galleries } from "./ombra-element";

/** What a page sets on the element. Undefined leaves each to the gallery. */
type Asked = Pick<GalleryProps, "open" | "activeId" | "payload" | "itemIds">;

const ASKED = ["open", "activeId", "payload", "itemIds"] as const;

/** Sets again what the page set before the element was defined, which hides the setter. */
export function takeEarly(element: HTMLElement, names: readonly string[]) {
  for (const name of names) {
    const early = Object.getOwnPropertyDescriptor(element, name);

    if (!early) continue;

    Reflect.deleteProperty(element, name);
    Object.assign(element, { [name]: early.value });
  }
}

/**
 * Holds a gallery: its triggers, whose order in the page is the gallery's, and one
 * `<ombra-portal>` with the viewer.
 *
 * Attributes:
 *
 * - `morph`: `flip` (the default), `vt` or `fade`. Reduced motion always fades.
 * - `morph-fallback`: `auto` (the default) steps down to a cheaper morph on a device that cannot
 *   keep up, and `off` never does.
 * - `slow`: triples every morph's duration, to inspect one frame by frame.
 * - `default-open`, `default-active-id`, `default-payload`: what the gallery starts with.
 *
 * Events, which do not bubble:
 *
 * - `ombra-open-change`, with `detail.open`: the viewer asks to open or close.
 * - `ombra-active-id-change`, with `detail.itemId`: it asks to show another item.
 * - `ombra-payload-change`, with `detail.payload`: a trigger with another payload asks to open.
 * - `ombra-render`: the parts have written to the page, before the frame paints and before a morph
 *   measures it. That is when to write what depends on the active item, such as a caption.
 *
 * The gallery answers its own requests until the page sets `open`, `activeId` or `payload`. From
 * then on the page holds that value and the event only asks: set the property to accept, at once or
 * within about a second, or leave it to refuse. Set it to `undefined` to hand it back.
 */
export class OmbraRootElement extends PageElement {
  static readonly observedAttributes: readonly string[] = ["morph", "morph-fallback", "slow"];

  #gallery: Gallery | null = null;

  #asked: Asked = {
    open: undefined,
    activeId: undefined,
    payload: undefined,
    itemIds: undefined,
  };

  /**
   * Brings back an item whose trigger is not on the page, such as a row a virtualized list left
   * out: scroll the list to it. Called when the active item changes while the viewer is open, and
   * when it closes. The close waits a few frames for the trigger, or for a returned Promise first,
   * and morphs onto it. Return `false` when the item cannot be shown, and the close fades at once.
   */
  // Declared only, so a page can set it before the element is defined.
  declare revealItem?: (itemId: string) => RevealResult;

  /** `closed` while no viewer is on the page. */
  get phase(): Phase {
    return this.#gallery?.state.phase ?? "closed";
  }

  /** Whether the viewer is open. A closing viewer already counts as closed. */
  get open(): boolean {
    return isOpening(this.phase);
  }

  set open(open: boolean | undefined) {
    this.#ask({ open });
  }

  /** The item the viewer shows, or the last one it did. */
  get activeId(): string | null {
    return this.#gallery?.state.activeId ?? null;
  }

  set activeId(activeId: string | null | undefined) {
    this.#ask({ activeId });
  }

  /** The key of the gallery the root holds, or null when no trigger has chosen one. */
  get payload(): string | null {
    return this.#gallery?.state.payload ?? null;
  }

  set payload(payload: string | null | undefined) {
    this.#ask({ payload });
  }

  /**
   * The gallery's items, in order. Set it to list them yourself instead of by the triggers. A
   * function builds the list from the payload of the trigger pressed, so one root can hold a gallery
   * per message or post. Set it again when what it reads has changed.
   */
  get itemIds(): readonly string[] {
    return this.#gallery?.state.itemIds ?? [];
  }

  set itemIds(itemIds: RootItemIds | undefined) {
    this.#ask({ itemIds });
  }

  /** Asks to open the viewer on an item, as a press on its trigger does. */
  requestOpen(itemId: string, payload?: string) {
    this.#gallery?.requestOpen(itemId, payload);
  }

  /** Asks to close the viewer, as Escape does. */
  requestClose() {
    this.#gallery?.root.requestClose();
  }

  /** Goes to an item of the open viewer, as the arrow keys do. */
  goTo(itemId: string) {
    this.#gallery?.goTo(itemId);
  }

  /** Goes one item back or forward. */
  step(by: -1 | 1) {
    this.#gallery?.step(by);
  }

  connectedCallback() {
    this.addRootClasses();
    takeEarly(this, ASKED);

    const gallery = createGallery(
      () => ({
        ...this.#asked,
        engine: parseMorphEngine(this.getAttribute("morph")),
        fallback: this.getAttribute("morph-fallback") === "off" ? "off" : "auto",
        slow: this.hasAttribute("slow"),
        defaultOpen: this.hasAttribute("default-open"),
        defaultActiveId: this.getAttribute("default-active-id"),
        defaultPayload: this.getAttribute("default-payload"),
        revealItem: this.revealItem && ((itemId) => this.revealItem?.(itemId)),
        onOpenChange: (open) => {
          this.dispatchEvent(new CustomEvent("ombra-open-change", { detail: { open } }));
        },
        onActiveIdChange: (itemId) => {
          this.dispatchEvent(new CustomEvent("ombra-active-id-change", { detail: { itemId } }));
        },
        onPayloadChange: (payload) => {
          this.dispatchEvent(new CustomEvent("ombra-payload-change", { detail: { payload } }));
        },
      }),
      () => {
        this.dispatchEvent(new Event("ombra-render"));
      },
    );

    this.#gallery = gallery;
    galleries.set(this, gallery);
    gallery.queueRender();
  }

  disconnectedCallback() {
    this.#gallery?.destroy();
    this.#gallery = null;
    galleries.delete(this);
  }

  attributeChangedCallback() {
    this.#gallery?.queueRender();
  }

  /** It has no box of its own. A recipe on top of it can have one. */
  protected addRootClasses() {
    this.classList.add("contents");
  }

  #ask(asked: Partial<Asked>) {
    this.#asked = { ...this.#asked, ...asked };
    this.#gallery?.queueRender();
  }
}
