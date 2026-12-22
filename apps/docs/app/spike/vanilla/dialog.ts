import { dialog } from "@ui-sdk/core/dialog";
// UI SDK's own entry for writing a renderer. It is not a public API, so the version is pinned.
import { applyAttrs, attrs, bind, present, subscribe } from "@ui-sdk/core/renderer";

export type DialogElements = {
  backdrop: HTMLElement;
  content: HTMLElement;
  title: HTMLElement;
  description: HTMLElement;
  close: HTMLElement;
};

export type GalleryDialogOptions = {
  id: string;
  /** A press on a trigger asks to open. */
  triggerPressed: (trigger: Element) => void;
  /** Escape, or a press on the close button or outside, asks to close. */
  closeRequested: () => void;
};

type Slot = keyof DialogElements | "trigger";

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

  const attach = (slot: Slot, element: HTMLElement, props: PartProps = {}) => {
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
    /** Makes a button open the dialog. Returns the stop. */
    trigger: (element: HTMLElement, itemId: string) => attach("trigger", element, { id: itemId }),

    /**
     * Opens the dialog on elements already in the page. Returns `close`, which gives the page back,
     * then calls `closed` once the elements can go.
     */
    show(elements: DialogElements) {
      instance.setOptions(settings(true));

      const content = {
        // In the top layer, where UI SDK puts a dialog by default, the photo in flight would pass
        // under it: the flight is an element of the body.
        inline: true,
        initialFocus: () => elements.close,
        // The morph driver returns focus, and knows whether the close was a keyboard one. Returning
        // it here too would ring the thumbnail for a frame after a swipe.
        finalFocus: "none",
      };

      const stops = [
        attach("title", elements.title),
        attach("description", elements.description),
        attach("close", elements.close, { id: "close" }),
        attach("backdrop", elements.backdrop),
        attach("content", elements.content, content),
      ];

      return {
        close(closed: () => void) {
          const part = instance.part("content", content);
          let done = false;

          const finish = () => {
            if (done || present(part)) return;

            done = true;

            for (const stop of stops) stop();

            closed();
          };

          stops.push(subscribe(part, finish));
          instance.setOptions(settings(false));
          finish();
        },
      };
    },

    destroy: () => instance.destroy(),
  };
}

export type GalleryDialog = ReturnType<typeof createGalleryDialog>;

export type ShownDialog = ReturnType<GalleryDialog["show"]>;
