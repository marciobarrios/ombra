import type { ReactNode } from "react";

export type ScenePhoto = { id: string; src: string };

/** The steps the picture changes at, in the walkthrough's order. */
const PHOTOS = 1;
const STATE = 2;
const TRIGGERS = 3;
const VIEWER = 4;
const SLIDES = 5;
const LIVE = 6;

/** The photo the picture opens. */
const PRESSED = 1;

const slow = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * What the reader has built by each step: the copied files, the thumbnails, the viewer, and in
 * the end the real thing. All but the last is a drawing, so assistive tech skips it.
 */
export function Scene({
  step,
  photos,
  installed,
  live,
}: {
  step: number;
  photos: readonly ScenePhoto[];
  installed: readonly string[];
  live: ReactNode;
}) {
  const opened = step >= VIEWER;

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-background">
      <div hidden={step !== LIVE} className="absolute inset-0 overflow-y-auto p-6">
        <p className="mb-4 text-sm text-foreground/70">Yours, running. Press a photo.</p>
        {live}
      </div>
      <div
        aria-hidden="true"
        className={`absolute inset-0 transition-opacity ${slow} ${step === LIVE ? "pointer-events-none opacity-0" : ""}`}
      >
        <div
          className={`absolute inset-0 flex flex-col justify-center gap-2 px-10 font-mono text-[13px] transition-opacity ${slow} ${step >= PHOTOS ? "opacity-0" : ""}`}
        >
          <span className="font-medium">components/ombra/</span>
          {installed.map((file) => (
            <span key={file} className="pl-5 text-foreground/70">
              {file}
            </span>
          ))}
        </div>
        <div
          className={`absolute inset-0 grid grid-cols-4 content-center gap-3 px-6 transition-opacity ${slow} ${step >= PHOTOS ? "" : "opacity-0"}`}
        >
          {photos.map((photo, index) => (
            <div key={photo.id}>
              <div
                className={`aspect-square overflow-hidden rounded-md outline-2 outline-offset-3 transition-[scale,outline-color] ${slow} ${
                  step === TRIGGERS && index === PRESSED
                    ? "scale-95 outline-brand"
                    : "outline-transparent"
                }`}
              >
                <img src={photo.src} alt="" className="size-full object-cover" />
              </div>
              <span
                className={`mt-2 block text-center font-mono text-xs transition-opacity ${slow} ${step === STATE || step === TRIGGERS ? "" : "opacity-0"}`}
              >
                {photo.id}
              </span>
            </div>
          ))}
        </div>
        <div
          className={`absolute inset-0 overflow-hidden bg-neutral-950 transition-opacity ${slow} ${opened ? "" : "opacity-0"}`}
        >
          <span className="absolute top-3 right-5 text-2xl leading-none text-white">×</span>
          <div
            className={`absolute inset-y-10 left-[20%] flex w-[60%] gap-[6%] transition-[translate,scale] ${slow} ${
              step >= SLIDES ? "-translate-x-[212%]" : "-translate-x-[106%]"
            } ${opened ? "" : "scale-50"}`}
          >
            {photos.map((photo, index) => (
              <img
                key={photo.id}
                src={photo.src}
                alt=""
                className={`h-full w-full shrink-0 rounded-md object-cover transition-opacity ${slow} ${
                  step >= SLIDES || index === PRESSED ? "" : "opacity-0"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
