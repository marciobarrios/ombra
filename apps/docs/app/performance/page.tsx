import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Performance budget — Ombra",
  description:
    "How Ombra measures its JavaScript budget, interaction latency, and frame time, and how to read the same numbers on an iPhone.",
};

export default function PerformancePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="font-display text-5xl leading-none">Performance budget</h1>
      <p className="mt-6 text-lg leading-8 text-foreground/80">
        The core is the gallery and album recipes bundled together, zoom included. The ceiling
        applies to the code a page loads up front; the zoom and pull gestures load on first use.
        React, Base UI, and <code className="font-mono text-base">cn</code> stay outside that
        number. CI fails when the bundle grows past the ceiling, and when a sampled Chromium frame,
        interaction or first open does.
      </p>

      <table className="mt-10 w-full text-left text-sm leading-6">
        <thead className="text-foreground/70">
          <tr className="border-b border-foreground/15">
            <th className="py-2 pr-4 font-medium">Check</th>
            <th className="py-2 pr-4 font-medium">Ceiling</th>
            <th className="py-2 font-medium">Where</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-foreground/10">
            <td className="py-3 pr-4">Core JavaScript, gzip</td>
            <td className="py-3 pr-4">35 KB</td>
            <td className="py-3">
              <code className="font-mono">pnpm budget</code>
            </td>
          </tr>
          <tr className="border-b border-foreground/10">
            <td className="py-3 pr-4">Animated properties</td>
            <td className="py-3 pr-4">transform, opacity, clip-path</td>
            <td className="py-3">Chromium, during the gestures below</td>
          </tr>
          <tr className="border-b border-foreground/10">
            <td className="py-3 pr-4">INP for open, close, navigation</td>
            <td className="py-3 pr-4">200 ms</td>
            <td className="py-3">Chromium event timing</td>
          </tr>
          <tr className="border-b border-foreground/10">
            <td className="py-3 pr-4">Longest frame in CI, after the first open</td>
            <td className="py-3 pr-4">50 ms</td>
            <td className="py-3">Chromium rAF and long-animation-frame</td>
          </tr>
          <tr className="border-b border-foreground/10">
            <td className="py-3 pr-4">CPU time per frame in CI, first open</td>
            <td className="py-3 pr-4">50 ms</td>
            <td className="py-3">Chromium trace, main thread</td>
          </tr>
          <tr className="border-b border-foreground/10">
            <td className="py-3 pr-4">Longest frame on an iPhone</td>
            <td className="py-3 pr-4">33 ms</td>
            <td className="py-3">Spike readout, by hand</td>
          </tr>
          <tr>
            <td className="py-3 pr-4">Animation library</td>
            <td className="py-3 pr-4">none in the core</td>
            <td className="py-3">
              <code className="font-mono">pnpm budget</code>
            </td>
          </tr>
        </tbody>
      </table>

      <h2 className="font-display mt-14 text-3xl">Size</h2>
      <p className="mt-4 leading-7 text-foreground/80">
        The pre-spike proposal was 12 KB gzipped. The shipped recipes load 34,863 bytes up front, so
        the enforced ceiling is 35 KB (35 × 1024 bytes). 977 bytes of headroom remain. With the zoom
        and pull gestures, which load once the page is idle or as the viewer first opens, they total
        41,486 bytes. Deep links (<code className="font-mono">OmbraHistory</code>) ship as a part of
        their own outside the recipes, so they cost the recipes nothing. Each change to the core
        still records its growth here. The first ceiling was 27 KB, set when the core measured
        26,252 bytes; it moved to 32 KB once captions left 78 bytes, to 33 KB when the morph from
        and to turned thumbnails added 401, to 34 KB to leave room for the rest of v1, and to 35 KB
        when the morph from a thumbnail&apos;s <code className="font-mono">object-position</code>{" "}
        crop added 622. Zoom and track arbitration added 571 bytes, keeping a zoomed photo above its
        neighbours 17, right-to-left scroll clamps 94, and the thumbnail strip&apos;s landmark and
        one-photo rule 56, and the natural-size zoom ceiling 298.{" "}
        <code className="font-mono">OmbraTitle</code> saved 6, and the trackpad momentum guard after
        a close added 138, and a trackpad close's focus return without a ring 162. Keeping the page
        locked through every close saved 37, and naming the album cover by its own text 12. The
        gallery&apos;s layout children and shared tile added 115, and moving the docs&apos; photo
        credit out of the recipe saved 95. Image loading (the active photo first, a fallback for a
        failed photo, and media that measures itself) added 740, and fading out a zoomed
        photo&apos;s neighbours 107. The default grid&apos;s gapless masonry placement added 422,
        and video items (a play badge, playback over the poster, and the close&apos;s dissolve)
        1,198. Windowing the slides, so a large gallery mounts only the photos near the one in view,
        added 383, and media without a size taking its ratio from the thumbnail 271. Jumping most of
        a long navigation at once, and mounting only the strip thumbnails near its view, added 411,
        and holding a swipe&apos;s photo while a parent that keeps the item in the URL answers 99.
        Mounting the slides near the view before the frame paints, so a fast fling never shows an
        empty slide, added 22. Keeping a swipe the track has not reported yet from a parent&apos;s
        late answer added 33, and hiding the viewer in print and the gallery&apos;s strip on short
        screens 44, and moving a landed clone with a scroll or resize while the photo decodes 12.
        Moving the edge cue and morph styles out of <code className="font-mono">&lt;style&gt;</code>{" "}
        elements and into the global CSS, so a strict style CSP keeps them, saved 413, and carrying
        the masonry&apos;s tile placement in digit classes and the media&apos;s ratio in a CSS
        variable, rather than inline styles, added 305. Stepping a slow device down to a cheaper
        morph for the session added 643, and closing the viewer with a pinch below the photo's
        fitted size 485. Warming the viewer&apos;s code before the first open, with that open&apos;s
        first frame building less, added 488, and starting the morph from the crop a
        thumbnail&apos;s <code className="font-mono">object-position</code> shows, rather than a
        centred one, 622. Rendering far slides as spacers, so a gallery of thousands of photos holds
        a few slide elements, added 914, past the 35 KB ceiling, which moved to 36 KB. Arrow keys
        that pan a zoomed photo added 221, and keeping the viewer&apos;s backdrop inside another
        dialog 13. A video&apos;s duration on its tile, a play mark in the strip and preloading by
        slide type added 335. Mirroring the arrow keys, buttons and strip edges right to left added
        82. The glide after a released pan of a zoomed photo added 559, past the 36 KB ceiling,
        which moved to 37 KB. Loading the zoom and pull gestures on first use took 5,346 bytes out
        of the up-front code, and the ceiling came down to 33 KB. Updating the hooks&apos; latest
        values after render rather than during it, so a Next.js app&apos;s React Compiler lint rules
        pass, added 102 up front. Rendering slides from item IDs, so the gallery calls its slide
        renderer only for the slides near view, added 416. A close that waits for a virtualized list
        to bring its trigger back added 785 up front. A gallery per payload in one root, with
        triggers that read only the root&apos;s actions, added 486 up front, past the 33 KB ceiling,
        which moved to 34 KB. Keeping the photo on screen in place while the collection changes
        around it added 327. Moving the behaviour into the framework-free{" "}
        <code className="font-mono">@useombra/core</code>, where the zoom and the pull share one
        loader, saved 90 up front and 149 in total, and moving the open and close driver there,
        behind an interface any framework can fill, added 513. Telling a glide&apos;s own scroll
        from slides added around it, when a slow frame hides more than half a slide, added 76. The
        slide track and the page zoom guard followed, and added 66. Moving the viewer's keys, chrome
        and gesture wiring into the core's <code className="font-mono">createViewer</code> saved
        212, and moving the root's parts registry and requests into the core&apos;s{" "}
        <code className="font-mono">createGalleryRoot</code> 76. Moving the thumbnail strip, photo
        loading and the controls&apos; focus rule there, so a page with no framework can use them,
        added 109, and returning focus for a dialog that leaves it alone 6. Registering{" "}
        <code className="font-mono">--ombra-pull-live</code> from the copied root, so a second add
        does not duplicate the <code className="font-mono">@property</code> rule, added 83 up front,
        past the 34 KB ceiling, which moved to 35 KB.
      </p>
      <p className="mt-4 leading-7 text-foreground/80">
        The budget also measures the two halves on their own. The framework-free core alone is
        31,477 bytes gzipped, with every export of every module the recipes load. The React layer
        alone is 12,795 bytes, with the core left external. Measured the same way, the Svelte layer
        alone is 15,300 bytes, the Vue layer alone 16,044, the Solid layer alone 13,929, and the
        custom elements, bento and mosaic included, 16,493. A page without a bundler loads the
        custom elements from a CDN in one file of 106,412 bytes, with the core and UI SDK inside,
        and a stylesheet of 8,986. Each part compresses separately there, so a layer and the core
        add up to more than their total.
      </p>
      <p className="mt-4 leading-7 text-foreground/80">
        <code className="font-mono">pnpm budget</code> bundles{" "}
        <code className="font-mono">OmbraGallery</code> and{" "}
        <code className="font-mono">OmbraAlbum</code> with esbuild, minified, packages external,
        split at each <code className="font-mono">import()</code>. External means{" "}
        <code className="font-mono">react</code>, <code className="font-mono">react-dom</code>,{" "}
        <code className="font-mono">@base-ui/react</code>, and <code className="font-mono">cn</code>
        . The up-front size is the entry and every chunk it imports statically, gzipped as one file,
        the way an app serves them with its own code; the total adds the chunks behind{" "}
        <code className="font-mono">import()</code>. Gzip is zlib level 9. The script also scans
        registry and core imports and <code className="font-mono">registry.json</code> dependencies
        for Motion, GSAP, anime.js, Popmotion, and React Spring, and exits non-zero if it finds one,
        if <code className="font-mono">zoom-engine.ts</code> or{" "}
        <code className="font-mono">pull-engine.ts</code> lands in the up-front chunks, or if the
        gzipped up-front size is over 35 KB. The unit test feeds the same check a size one byte over
        the limit and expects that failure.
      </p>

      <h2 className="font-display mt-14 text-3xl">What the core is allowed to animate</h2>
      <p className="mt-4 leading-7 text-foreground/80">
        Motion stays on the compositor: transform, opacity, and clip-path. Two measured exceptions
        stay on the allow-list. The FLIP clone animates{" "}
        <code className="font-mono">border-radius</code> in its own effect so the corner stays 6 px
        on screen while the moving effect stays <code className="font-mono">transform</code> only. A
        pull snap animates the custom property <code className="font-mono">--ombra-pull-live</code>,
        which the pull stylesheet turns into transform and opacity, and animates the sheet&apos;s
        radius back to zero with that snap. The Chromium test reads{" "}
        <code className="font-mono">getAnimations()</code> during open, pinch, pan, pull, and close,
        and fails if a keyframe uses anything else.
      </p>

      <h2 className="font-display mt-14 text-3xl">Frames and interactions in Chromium</h2>
      <p className="mt-4 leading-7 text-foreground/80">
        <code className="font-mono">e2e/frame-budget.spec.ts</code> runs in desktop Chromium. It
        opens the spike on FLIP, then samples the page&apos;s first open (which also decodes the
        first photo), a second open, an arrow-key slide, a synthetic pinch, a mouse pan, a short
        pull that snaps back, and close. A <code className="font-mono">requestAnimationFrame</code>{" "}
        loop records every frame delta.
        <code className="font-mono"> PerformanceObserver</code> records{" "}
        <code className="font-mono">long-animation-frame</code> entries and event timings. The
        longest frame in each gesture after the first open has to be at or below 50 ms, and every
        event-timing duration in those windows at or below 200 ms. Pinch is dispatched as touch
        pointers, so it has no trusted interaction id; open, navigation, pan, pull, and close do.
        Fifty milliseconds is the automated bar because that is where Chromium starts a long
        animation frame, and because the runner is not an iPhone. A frame that used to be 16 ms and
        becomes a long task fails this check.
      </p>
      <p className="mt-4 leading-7 text-foreground/80">
        The page&apos;s first open is judged on CPU time instead: the main-thread work any one frame
        waited for may use at most 50 ms, read from a Chromium trace. A runner short of cores drops
        frames in that open whatever the viewer does, and raises its CPU time far less.
      </p>

      <h2 className="font-display mt-14 text-3xl">Reading frame time on an iPhone</h2>
      <p className="mt-4 leading-7 text-foreground/80">
        The phone bar is 33 ms, one frame at 30 Hz. The spike readout is the procedure. Running it
        on a device is a separate pass and does not block the automated checks.
      </p>
      <ol className="mt-4 list-decimal space-y-3 pl-5 leading-7 text-foreground/80">
        <li>
          Open{" "}
          <Link href="/spike" className="underline-offset-4 hover:underline">
            /spike
          </Link>{" "}
          on the phone. Note the model, the iOS version, and whether Low Power Mode is on. Repeat
          the run with Low Power Mode on.
        </li>
        <li>
          The header readout shows the last open and the last close: longest frame, dropped-frame
          count, and the median frame interval, sampled with{" "}
          <code className="font-mono">requestAnimationFrame</code>. A frame counts as dropped at
          1.5× that interval, so a steady 30 Hz Low Power Mode run is not a pile of drops.{" "}
          <code className="font-mono">mid</code> leaves out the first frame (mount and decode) and
          the last (settle).
        </li>
        <li>
          Morph: open <code className="font-mono">/spike?bench=1</code> and tap{" "}
          <strong>Run 10× per engine</strong>. Don&apos;t touch the screen. Pass when, for each
          engine, the longest frame is at or below 33 ms and <code className="font-mono">mid</code>{" "}
          is clean in at least 9 of 10 runs. Screenshot the table.
        </li>
        <li>
          Pull: drag down a short way and release, then drag past the dismiss point. The dismissing
          pull ends in a close, which the readout records. Pass when that close stays at or below 33
          ms and the snap-back does not hold a frame.
        </li>
        <li>
          Pinch and pan: pinch to zoom, pan inside the photo, then pan past the edge. The bench does
          not drive fingers, so watch the gesture. A held frame fails the 33 ms bar; record a screen
          capture when one shows. The same gestures are sampled automatically in Chromium.
        </li>
      </ol>
      <p className="mt-4 leading-7 text-foreground/80">
        The rest of the phone checklist (engines, off-screen close, zoom arbitration) stays in the{" "}
        <Link href="/spike" className="underline-offset-4 hover:underline">
          spike
        </Link>{" "}
        notes.
      </p>

      <p className="mt-12">
        <Link
          href="/spike"
          className="inline-flex min-h-11 items-center rounded-full bg-foreground px-5 text-sm text-background"
        >
          Open the morph spike
        </Link>
      </p>
    </main>
  );
}
