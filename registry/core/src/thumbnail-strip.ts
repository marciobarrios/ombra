import { centredLeft } from "./scroll-range";

/** The thumbnail strip, as a framework layer drives it. */
export type ThumbnailStrip = {
  /** Reports whether a thumbnail is near the strip's view, until the returned cleanup runs. */
  watch: (thumbnail: Element, report: (near: boolean) => void) => () => void;
  /**
   * Starts watching and measuring the strip and the row inside it that holds the thumbnails.
   * Returns the stop. Thumbnails may be watched before or after.
   */
  bind: (strip: HTMLElement, row: HTMLElement) => () => void;
  /** Scrolls the bound strip to its active thumbnail, the one with `data-active="true"`. */
  centre: (behavior: ScrollBehavior) => void;
};

/**
 * Runs the thumbnail strip. A long one mounts only the thumbnails within one strip width of its
 * view, so a large gallery holds a few dozen thumbnail images rather than one per item (MAR-31).
 * `measured` hears whether the thumbnails overflow the strip; the same value can repeat.
 */
export function createThumbnailStrip(measured: (overflowing: boolean) => void): ThumbnailStrip {
  const reports = new Map<Element, (near: boolean) => void>();
  let bound: { strip: HTMLElement; views: IntersectionObserver } | null = null;

  return {
    watch(thumbnail, report) {
      reports.set(thumbnail, report);
      bound?.views.observe(thumbnail);

      return () => {
        reports.delete(thumbnail);
        bound?.views.unobserve(thumbnail);
      };
    },

    bind(strip, row) {
      const views = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) reports.get(entry.target)?.(entry.isIntersecting);
        },
        { root: strip, rootMargin: "0px 100%" },
      );

      const measure = () => {
        const style = getComputedStyle(row);
        const pad = Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);

        measured(row.scrollWidth - pad > strip.clientWidth + 1);
      };

      const sizes = new ResizeObserver(measure);

      bound = { strip, views };

      for (const thumbnail of reports.keys()) views.observe(thumbnail);

      measure();
      sizes.observe(strip);
      sizes.observe(row);

      return () => {
        bound = null;
        views.disconnect();
        sizes.disconnect();
      };
    },

    centre(behavior) {
      const strip = bound?.strip;

      const current = strip?.querySelector<HTMLElement>(
        "[data-slot=ombra-thumbnail][data-active=true]",
      );

      if (!strip || !current) return;

      const left = centredLeft(strip, current);
      // More than two strip widths away, a glide would pass thumbnails too fast to mount.
      const far = Math.abs(left - strip.scrollLeft) > 2 * strip.clientWidth;

      strip.scrollTo({ left, behavior: far ? "instant" : behavior });
    },
  };
}

// From Ombra 0.1.0, item @ombra/ombra-core. Upgrade guide: https://www.useombra.dev/docs/upgrading
