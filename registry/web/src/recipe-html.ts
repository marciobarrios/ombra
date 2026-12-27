// The fixed markup the recipes share. Nothing of a page goes into these strings: an item's text and
// addresses are set as attributes and text, so they need no escaping.

/** Parses fixed markup. Its elements start once they are on the page. */
export function contentFrom(html: string): DocumentFragment {
  const template = document.createElement("template");

  template.innerHTML = html;

  return template.content;
}

/** The one element that fixed markup holds. */
export function elementFrom(html: string): HTMLElement {
  const element = contentFrom(html).firstElementChild;

  if (!(element instanceof HTMLElement)) throw new Error("Ombra: a recipe's markup is empty.");

  return element;
}

/**
 * The gallery's and the album's stroked icons, from one path. Decorative: the button around it has
 * the name.
 */
export const icon = (path: string, className = "size-5") =>
  `<svg viewBox="0 0 20 20" class="${className}" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>`;

// Right to left, previous points right and next points left.
export const PREVIOUS_ICON = icon("M12 4 L6 10 L12 16", "size-5 rtl:-scale-x-100");
export const NEXT_ICON = icon("M8 4 L14 10 L8 16", "size-5 rtl:-scale-x-100");
export const CLOSE_ICON = icon("M5 5 L15 15 M15 5 L5 15");

/**
 * The play triangle. The stroke rounds its corners. Its box sits 1px right of centre: centred
 * exactly, its weight reads to the left, and centring its area pushes the tip too far.
 */
export const PLAY_MARK = `<path d="M8 6 L18 12 L8 18 Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />`;

/** A control around its button, which `nameControls` names. */
export const control = (tag: string, content: string, className = "") =>
  `<${tag}><button type="button" class="${className}">${content}</button></${tag}>`;

/** A failed photo keeps its box, and the viewer stays usable around it. `withFallback` adds its text. */
const MEDIA_FALLBACK = `<span data-slot="ombra-media-fallback" class="absolute inset-0 hidden items-center justify-center p-4 text-center text-sm text-(--ombra-ink)/70 group-data-[status=error]/media:flex"></span>`;

/** The one `<ombra-media>` that fixed markup holds, with the text for a photo that fails to load. */
export function withFallback<Holder extends Element>(holder: Holder, failed: string): Holder {
  const fallback = elementFrom(MEDIA_FALLBACK);

  fallback.textContent = failed;
  (holder.matches("ombra-media") ? holder : holder.querySelector("ombra-media"))?.append(fallback);

  return holder;
}
