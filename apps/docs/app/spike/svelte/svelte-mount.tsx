"use client";

/**
 * Hands the page's element to the gallery, and takes it back as the page leaves. The import waits
 * for the browser: Next.js compiles the gallery only for it. `apps/sveltekit` renders it on a server.
 */
function mount(host: HTMLDivElement | null) {
  if (!host) return;

  let left = false;
  let unmount: (() => void) | undefined;

  void import("./svelte-bench").then(({ mountSvelteBench }) => {
    if (!left) unmount = mountSvelteBench(host, new URLSearchParams(window.location.search));
  });

  return () => {
    left = true;
    unmount?.();
  };
}

export function SvelteMount() {
  return <div ref={mount} />;
}
