import { dialog } from "@ui-sdk/core/dialog";
// UI SDK's own entry for writing a renderer. It is not a public API, so the version is pinned.
import { applyAttrs, attrs, bind, subscribe } from "@ui-sdk/core/renderer";

export type GalleryDialogOptions = {
  id: string;
  /** A press on a trigger asks to open. */
  triggerPressed: (trigger: Element) => void;
  /** Escape, or a press on the close button or outside, asks to close. */
  closeRequested: () => void;
};

export type DialogSlot = "trigger" | "backdrop" | "content" | "title" | "description" | "close";

type PartProps = Parameters<ReturnType<typeof dialog>["part"]>[1];

/**
 * UI SDK's modal dialog on elements the page already made. It never opens or closes by itself:
 * the gallery's phase decides, and it only asks.
 */
export function createGalleryDialog(options: GalleryDialogOptions) {
  const { id, triggerPressed, closeRequested } = options;

  const settings = (open: boolean): Parameters<typeof dialog>[0] => ({
    id,
    open,
    modal: true,
    onOpenChange: (next, details) => {
      details.cancel();

      const target = details.event?.target;

      const trigger =
        target instanceof Element ? target.closest("[data-slot=ombra-trigger]") : null;

      if (!next) closeRequested();
      else if (trigger) triggerPressed(trigger);
    },
  });

  const instance = dialog(settings(false));

  const attach = (slot: DialogSlot, element: HTMLElement, props: PartProps = {}) => {
    const part = instance.part(slot, props);

    const sync = () => {
      // The parts keep Ombra's own slot names, which its CSS and the core find them by.
      const { "data-slot": _slot, ...own } = attrs(part);

      applyAttrs(element, own);
    };

    sync();

    const unsubscribe = subscribe(part, sync);
    const unbind = bind(part, element);

    return () => {
      unsubscribe();
      unbind();
    };
  };

  return {
    /**
     * Makes an element of the page a part of the dialog. Returns the stop, which gives the page back
     * at once, so the element can go.
     */
    attach,

    /** Makes a button open the dialog. Returns the stop. */
    trigger: (element: HTMLElement, itemId: string) => attach("trigger", element, { id: itemId }),

    /** The viewer's element. `focused` is what takes the focus as the dialog opens. */
    content: (element: HTMLElement, focused: () => HTMLElement | null) =>
      attach("content", element, {
        // In the top layer, where UI SDK puts a dialog by default, the photo in flight would pass
        // under it: the flight is an element of the body.
        inline: true,
        initialFocus: focused,
        // The core returns focus: it knows whether the close was a keyboard one, so the thumbnail
        // never shows a ring after a swipe.
        finalFocus: "none",
      }),

    /**
     * Call it before the parts attach, and again before they stop. Stopping them ends any exit UI
     * SDK still waits for: a view transition needs the dialog gone by the time its update returns.
     */
    setOpen(open: boolean) {
      instance.setOptions(settings(open));
    },

    destroy: () => instance.destroy(),
  };
}

export type GalleryDialog = ReturnType<typeof createGalleryDialog>;
