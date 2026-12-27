/**
 * A box whose value changes without telling anyone. Per-frame values and a framework's latest
 * props reach the controllers through one, so nothing has to render. A React ref is one as it is;
 * other frameworks pass a plain object, or a getter over their own state.
 */
export type Cell<T> = { current: T };

/** A box the core only reads. */
export type Live<T> = { readonly current: T };

// From Ombra 0.2.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
