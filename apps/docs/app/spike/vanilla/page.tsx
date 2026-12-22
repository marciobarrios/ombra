import { VanillaMount } from "./vanilla-mount";

/**
 * Test bench for Ombra with no framework (MAR-299): the gallery is plain DOM on the core and UI
 * SDK's core. It takes `/spike`'s `engine`, `slow`, `tilt`, `photos`, `dir` and `fallback`, and
 * `?bench=zoom` makes it the `/spike/zoom` bench, with its `zoom`.
 */
export default function VanillaPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      {/* UI SDK writes its style resets to a constructed sheet when a page names an empty nonce,
          so it keeps working under a strict style CSP (MAR-85). */}
      <meta property="csp-nonce" nonce="" />
      <h1 className="font-display text-5xl leading-none text-foreground sm:text-7xl">
        Ombra without a framework.
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-foreground/80">
        The same gallery as the spike, in plain DOM. It shows what a framework layer has to bring to
        Ombra&rsquo;s core.
      </p>
      <div className="mt-12">
        <VanillaMount />
      </div>
    </main>
  );
}
