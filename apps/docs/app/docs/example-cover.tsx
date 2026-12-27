import type { ReactNode } from "react";

import { exampleCover } from "../../lib/example-catalog";

function Shot({ file, className = "" }: { file: string | undefined; className?: string }) {
  if (!file) return null;

  return (
    <img
      src={`/photos/covers/${file}.webp`}
      alt=""
      loading="lazy"
      decoding="async"
      className={`min-h-0 min-w-0 object-cover ${className}`}
    />
  );
}

/** A line of text, drawn. */
function Line({ className }: { className: string }) {
  return <span className={`block h-1.5 shrink-0 rounded-full bg-foreground/15 ${className}`} />;
}

function Viewer({ file, children }: { file: string | undefined; children?: ReactNode }) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-[5%] bg-neutral-950 p-[7%]">
      <span className="absolute top-[6%] right-[5%] size-3 rounded-full bg-white/30" />
      <Shot file={file} className="aspect-3/2 max-h-full w-4/5 rounded-[3px]" />
      {children}
    </div>
  );
}

/**
 * The picture on an example's card: a small drawing of its layout with real photos in it, so
 * the cards tell apart at a glance. Decorative, because the card's title says what it is.
 */
function Drawing({ name }: { name: string }) {
  const { kind, photos } = exampleCover(name);
  const [first, second, third] = photos;
  const tile = "size-full rounded-[3px]";

  switch (kind) {
    case "single":
      return (
        <div className="grid size-full place-items-center p-[12%]">
          <Shot file={first} className="size-full rounded-[4px] shadow-lg" />
        </div>
      );
    case "viewer":
      return <Viewer file={first} />;
    case "viewer-strip":
      return (
        <Viewer file={first}>
          <div className="flex h-[13%] shrink-0 justify-center gap-1">
            {photos.map((file) => (
              <Shot
                key={file}
                file={file}
                className={`aspect-square h-full rounded-[2px] ${file === first ? "outline-1 outline-offset-1 outline-white" : "opacity-60"}`}
              />
            ))}
          </div>
        </Viewer>
      );
    case "viewer-bar":
      return (
        <Viewer file={first}>
          <div className="flex shrink-0 gap-1.5 rounded-full bg-white/15 px-2.5 py-1.5">
            <span className="size-2 rounded-full bg-white/70" />
            <span className="h-2 w-6 rounded-full bg-white/40" />
            <span className="size-2 rounded-full bg-white/70" />
          </div>
        </Viewer>
      );
    case "grid":
      return (
        <div className="grid size-full grid-cols-3 grid-rows-2 gap-1.5 p-[7%]">
          {photos.map((file) => (
            <Shot key={file} file={file} className={tile} />
          ))}
        </div>
      );
    case "dense":
      return (
        <div className="grid size-full grid-cols-8 gap-0.5 p-1">
          {Array.from({ length: 48 }, (_, index) => (
            <Shot
              key={index}
              file={photos[(index * 5 + Math.floor(index / 8)) % photos.length]}
              className="size-full"
            />
          ))}
        </div>
      );
    case "bento":
      return (
        <div className="grid size-full grid-cols-4 grid-rows-2 gap-1.5 p-[7%] [&>:first-child]:col-span-2 [&>:first-child]:row-span-2">
          {photos.map((file) => (
            <Shot key={file} file={file} className={tile} />
          ))}
        </div>
      );
    case "stack":
      return (
        <div className="relative size-full">
          <Shot
            file={third}
            className="absolute inset-[18%] size-[64%] rotate-6 rounded-[4px] shadow-md"
          />
          <Shot
            file={second}
            className="absolute inset-[18%] size-[64%] -rotate-3 rounded-[4px] shadow-md"
          />
          <Shot file={first} className="absolute inset-[18%] size-[64%] rounded-[4px] shadow-lg" />
        </div>
      );
    case "video":
      return (
        <div className="relative size-full">
          <Shot file={first} className="size-full" />
          <span className="absolute top-1/2 left-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/55">
            <span className="ml-1 border-y-8 border-l-[13px] border-y-transparent border-l-white" />
          </span>
          <span className="absolute inset-x-[7%] bottom-[8%] h-1 rounded-full bg-white/40">
            <span className="block h-full w-2/5 rounded-full bg-white" />
          </span>
        </div>
      );
    case "button":
      return (
        <div className="flex size-full flex-col items-center justify-center gap-[7%] p-[8%]">
          <div className="grid h-3/5 w-full grid-cols-3 gap-1.5">
            {photos.map((file) => (
              <Shot key={file} file={file} className={tile} />
            ))}
          </div>
          <span className="flex h-6 w-24 items-center justify-center rounded-full bg-foreground">
            <span className="h-1.5 w-12 rounded-full bg-background/70" />
          </span>
        </div>
      );
    case "route":
      return (
        <div className="flex size-full flex-col gap-[5%] p-[7%]">
          <div className="flex h-5 shrink-0 items-center gap-1 rounded-full bg-background px-2.5">
            <Line className="w-10" />
            <span className="block h-1.5 w-14 rounded-full bg-brand" />
          </div>
          <Shot file={first} className="w-full flex-1 rounded-[4px]" />
        </div>
      );
    case "columns":
      return (
        <div className="grid size-full grid-cols-3 gap-1.5 overflow-hidden px-[7%]">
          {[0, 1, 2].map((column) => (
            <div
              key={column}
              className={`flex flex-col gap-1.5 ${column === 1 ? "-mt-[45%]" : "-mt-[12%]"}`}
            >
              {[photos[column], photos[column + 3], photos[(column + 1) % 3]].map((file) => (
                <Shot key={file} file={file} className="aspect-3/4 w-full rounded-[3px]" />
              ))}
            </div>
          ))}
        </div>
      );
    case "fade":
      return (
        <div className="relative size-full">
          <Shot file={first} className="absolute inset-0 size-full" />
          <Shot
            file={second}
            className="absolute inset-0 size-full mask-r-from-30% mask-r-to-70%"
          />
        </div>
      );
    case "product":
      return (
        <div className="grid size-full grid-cols-[1.35fr_1fr] gap-[6%] p-[7%]">
          <div className="grid min-h-0 grid-rows-[1fr_24%] gap-1.5">
            <Shot file={first} className={tile} />
            <div className="grid min-h-0 grid-cols-3 gap-1.5">
              {photos.slice(1).map((file) => (
                <Shot key={file} file={file} className={tile} />
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-center gap-2">
            <Line className="h-2 w-4/5 bg-foreground/50" />
            <Line className="w-2/5" />
            <div className="mt-1 flex gap-1.5">
              <span className="size-4 rounded-full bg-brand outline-1 outline-offset-1 outline-foreground" />
              <span className="size-4 rounded-full bg-foreground/25" />
            </div>
            <span className="mt-1 h-6 w-full rounded-full bg-foreground" />
          </div>
        </div>
      );
    case "chat":
      return (
        <div className="flex size-full flex-col justify-end gap-2 p-[7%]">
          <Shot file={first} className="h-[38%] w-1/2 rounded-xl rounded-bl-sm" />
          <span className="flex h-6 w-1/3 items-center justify-center self-end rounded-xl rounded-br-sm bg-foreground">
            <span className="h-1.5 w-3/5 rounded-full bg-background/70" />
          </span>
          <div className="grid h-[30%] w-3/5 grid-cols-2 gap-1 overflow-hidden rounded-xl rounded-bl-sm">
            <Shot file={second} className="size-full" />
            <Shot file={third} className="size-full" />
          </div>
        </div>
      );
    case "article":
      return (
        <div className="mx-auto flex size-full w-3/4 flex-col gap-2 pt-[8%]">
          <Line className="h-2.5 w-3/4 bg-foreground/50" />
          <Line className="w-full" />
          <Line className="w-5/6" />
          <Shot file={first} className="my-0.5 h-2/5 w-full shrink-0 rounded-[3px]" />
          <Line className="w-full" />
          <Line className="w-full" />
          <Shot file={second} className="mt-0.5 h-2/5 w-full shrink-0 rounded-t-[3px]" />
        </div>
      );
    case "listing":
      return (
        <div className="flex size-full flex-col gap-2 p-[7%]">
          <div className="relative min-h-0 flex-1">
            <Shot file={first} className={tile} />
            <span className="absolute right-2 bottom-2 h-5 w-16 rounded-full bg-white" />
          </div>
          <div className="grid h-1/5 shrink-0 grid-cols-3 gap-1.5">
            {photos.slice(1).map((file) => (
              <Shot key={file} file={file} className={tile} />
            ))}
          </div>
        </div>
      );
    case "post":
      return (
        <div className="mx-auto flex size-full w-3/5 flex-col gap-2 bg-background px-[5%] pt-[6%]">
          <div className="flex items-center gap-2">
            <span className="size-5 shrink-0 rounded-full bg-brand" />
            <Line className="w-16" />
          </div>
          <div className="grid h-3/5 shrink-0 grid-cols-2 grid-rows-2 gap-1 [&>:first-child]:row-span-2">
            {photos.map((file) => (
              <Shot key={file} file={file} className={tile} />
            ))}
          </div>
          <Line className="w-full" />
          <Line className="w-2/3" />
        </div>
      );
  }
}

export function ExampleCover({ name }: { name: string }) {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-4/3 overflow-hidden rounded-lg bg-foreground/[0.06]"
    >
      <div className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-[1.03] motion-reduce:transition-none">
        <Drawing name={name} />
      </div>
    </div>
  );
}
