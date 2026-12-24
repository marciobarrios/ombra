import { SvelteMount } from "./svelte-mount";

/**
 * Test bench for Ombra's Svelte layer (MAR-742): the spike's gallery on `@ombra/svelte`. It takes
 * `/spike`'s `engine`, `slow`, `tilt`, `photos`, `dir` and `fallback`. `?bench=zoom` is the
 * `/spike/zoom` bench with its `?zoom=`, `?bench=root` the `/spike/root` one, `?bench=recipes`
 * the `/spike/recipes` one, and `?bench=video` opens on a video.
 */
export default function SveltePage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      {/* UI SDK writes its style resets to a constructed sheet when a page names an empty nonce,
          so it keeps working under a strict style CSP (MAR-85). */}
      <meta property="csp-nonce" nonce="" />
      <h1 className="font-display text-5xl leading-none text-foreground sm:text-7xl">
        Ombra in Svelte.
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-foreground/80">
        The same gallery as the spike, from Svelte 5 components on Ombra&rsquo;s core.
      </p>
      <div className="mt-12">
        <SvelteMount />
      </div>
    </main>
  );
}
