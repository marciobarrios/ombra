"use client";

import { useEffect } from "react";

/**
 * A theme's CSS, applied while the page that shows it is on screen. Next.js keeps a visited
 * page mounted but hidden, and a `<style>` in it would keep styling every other page, so the
 * sheet goes into `<head>` in an effect, whose cleanup runs when the page is hidden too.
 */
export function ThemeStyle({ theme, css }: { theme: string; css: string }) {
  useEffect(() => {
    const style = document.createElement("style");

    style.dataset.ombraTheme = theme;
    style.textContent = css;
    document.head.append(style);

    return () => style.remove();
  }, [theme, css]);

  return null;
}
