"use client";

import { mountVanillaBench } from "./vanilla-bench";

/** Hands the page's element to the gallery, and takes it back as the page leaves. */
function mount(host: HTMLDivElement | null) {
  if (host) return mountVanillaBench(host, new URLSearchParams(window.location.search));
}

export function VanillaMount() {
  return <div ref={mount} />;
}
