/**
 * Returns focus to a trigger when the viewer closes, with a ring only after a keyboard close.
 *
 * The browser decides whether focus moved by script shows a ring from the last input, and
 * a wheel does not count as one: a trackpad swipe that closes the viewer would leave a
 * keyboard ring on the thumbnail. So the viewer tells it which input closed it.
 */
export function focusReturn() {
  let lastInput: "keyboard" | "pointer" | null = null;

  const keyboard = () => {
    lastInput = "keyboard";
  };

  const pointer = () => {
    lastInput = "pointer";
  };

  return {
    /** Follows the input while the viewer shows. Returns the stop. */
    watchInput(): () => void {
      lastInput = null;

      const capture = { capture: true, passive: true };

      window.addEventListener("keydown", keyboard, capture);
      window.addEventListener("pointerdown", pointer, capture);
      window.addEventListener("wheel", pointer, capture);

      return () => {
        window.removeEventListener("keydown", keyboard, capture);
        window.removeEventListener("pointerdown", pointer, capture);
        window.removeEventListener("wheel", pointer, capture);
      };
    },
    returnFocus(target: HTMLElement) {
      // TypeScript before 6 has no `focusVisible`; browsers without it ignore the option.
      const options: FocusOptions & { focusVisible?: boolean } = { preventScroll: true };

      if (lastInput !== null) options.focusVisible = lastInput === "keyboard";

      // The dialog may have returned focus already, and focusing the active element again
      // changes nothing, so a ring it drew has to be dropped first.
      if (options.focusVisible === false && target.matches(":focus-visible")) target.blur();

      target.focus(options);
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
