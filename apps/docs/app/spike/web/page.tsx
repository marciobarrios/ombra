import { WebMount } from "./mount";

/**
 * Test bench for Ombra's custom elements (MAR-359): the spike's gallery as plain HTML, on
 * `@useombra/web`. It takes `/spike`'s `engine`, `slow`, `tilt`, `photos`, `dir` and `fallback`.
 */
export default function WebPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      {/* UI SDK writes its style resets to a constructed sheet when a page names an empty nonce,
          so it keeps working under a strict style CSP (MAR-85). */}
      <meta property="csp-nonce" nonce="" />
      <h1 className="font-display text-5xl leading-none text-foreground sm:text-7xl">
        Ombra in plain HTML.
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-foreground/80">
        The same gallery as the spike, from custom elements on Ombra&rsquo;s core.
      </p>
      <div className="mt-12">
        <WebMount />
      </div>
    </main>
  );
}
