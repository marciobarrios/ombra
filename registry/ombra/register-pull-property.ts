/**
 * Registers `--ombra-pull-live` as a number so a pull can interpolate it and `calc()` can read it.
 *
 * The `ombra` item used to ship this as `@property` in its `css`. shadcn 4.23 writes that rule,
 * then does not recognise it on the next add, and appends another copy (MAR-595). Wrapping the
 * rule in `@layer` or `@supports` makes shadcn drop it. `CSS.registerProperty` is the same
 * registration, from the copied root, and a re-add leaves the stylesheet alone.
 *
 * Safe to call more than once: a second root, or a leftover `@property` already in the CSS,
 * throws and is ignored. On the server `CSS` is missing, and the `:root` default covers rest.
 */
export function registerPullProperty(): void {
  const css = globalThis.CSS;

  if (css?.registerProperty === undefined) return;

  try {
    css.registerProperty({
      name: "--ombra-pull-live",
      syntax: "<number>",
      inherits: true,
      initialValue: "0",
    });
  } catch {
    // Already registered by this function, by another root, or by an `@property` rule.
  }
}

// From Ombra 0.2.0, item @ombra/ombra. Upgrade guide: https://www.useombra.dev/docs/upgrading
