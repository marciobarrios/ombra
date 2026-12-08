type Rgb = readonly [number, number, number];

/** A parsed `#rrggbb` or `#rrggbbaa` colour, channels from 0 to 1. */
type ParsedColour = { rgb: Rgb; alpha: number };

/** WCAG AA for body text, with a little room so axe's own rounding cannot tip a token under. */
const TARGET_RATIO = 4.6;

export function parseHex(hex: string): ParsedColour {
  const value = hex.replace("#", "");
  const channel = (index: number) => parseInt(value.slice(index, index + 2), 16) / 255;

  return {
    rgb: [channel(0), channel(2), channel(4)],
    alpha: value.length === 8 ? channel(6) : 1,
  };
}

function toHex(rgb: Rgb): string {
  const channel = (value: number) =>
    Math.round(Math.min(1, Math.max(0, value)) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${rgb.map(channel).join("")}`;
}

function toLinear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function fromLinear(value: number): number {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

function luminance(rgb: Rgb): number {
  return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
}

/** The WCAG contrast ratio of two opaque colours. */
export function contrast(first: Rgb, second: Rgb): number {
  const a = luminance(first);
  const b = luminance(second);

  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** sRGB to OKLab, so a change of lightness keeps the hue. */
function toOklab(rgb: Rgb): Rgb {
  const r = toLinear(rgb[0]);
  const g = toLinear(rgb[1]);
  const b = toLinear(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab(lab: Rgb): Rgb {
  const [lightness, a, b] = lab;
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const cache = new Map<string, string>();

/**
 * The theme colour moved just far enough from `background` to read at AA: darker on a light
 * panel, lighter on a dark one, with the same hue. A colour with alpha is first flattened onto
 * the panel, which is what the reader sees. A colour that already passes comes back unchanged.
 */
export function readableOn(color: string, background: string): string {
  const key = `${color}|${background}`;
  const known = cache.get(key);

  if (known) return known;

  const panel = parseHex(background).rgb;
  const { rgb, alpha } = parseHex(color);

  const flat: Rgb = [
    rgb[0] * alpha + panel[0] * (1 - alpha),
    rgb[1] * alpha + panel[1] * (1 - alpha),
    rgb[2] * alpha + panel[2] * (1 - alpha),
  ];

  let result = alpha === 1 ? color : toHex(flat);

  if (contrast(flat, panel) < TARGET_RATIO) {
    const step = luminance(panel) > 0.5 ? -0.005 : 0.005;
    const [lightness, a, b] = toOklab(flat);
    let candidate = flat;

    for (let next = lightness; next > 0 && next < 1; next += step) {
      candidate = fromOklab([next, a, b]);

      if (contrast(candidate, panel) >= TARGET_RATIO) break;
    }

    result = toHex(candidate);
  }

  cache.set(key, result);

  return result;
}

/** An sRGB colour with alpha, as a browser would composite it. */
export type Colour = { rgb: Rgb; alpha: number };

const NAMED_COLOURS = new Map<string, Colour>([
  ["white", { rgb: [1, 1, 1], alpha: 1 }],
  ["black", { rgb: [0, 0, 0], alpha: 1 }],
  ["transparent", { rgb: [0, 0, 0], alpha: 0 }],
]);

/** The comma-separated arguments of a CSS function, split only at its own depth. */
function splitArguments(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];

    depth += (char === "(" ? 1 : 0) - (char === ")" ? 1 : 0);

    if (char === "," && depth === 0) {
      parts.push(body.slice(start, index).trim());
      start = index + 1;
    }
  }

  parts.push(body.slice(start).trim());

  return parts;
}

/** The text between a function's outer parentheses. */
function functionBody(value: string, name: string): string | null {
  return value.startsWith(`${name}(`) && value.endsWith(")")
    ? value.slice(name.length + 1, -1)
    : null;
}

/**
 * Resolves the colour syntax the themes use (hex, `oklch()`, `white`, `black`, `transparent`,
 * `var()` with a fallback, and `color-mix(in oklab, …)`) against a set of custom properties,
 * so a theme's tokens can be checked for contrast on a given page without a browser.
 */
export function resolveColour(value: string, properties: Record<string, string>): Colour {
  const text = value.trim();

  const named = NAMED_COLOURS.get(text);

  if (named) return named;

  if (text.startsWith("#")) return parseHex(text);

  const variable = functionBody(text, "var");

  if (variable !== null) {
    const [name = "", fallback] = splitArguments(variable);
    const known = properties[name] ?? fallback;

    if (known === undefined) throw new Error(`Unset custom property ${name}`);

    return resolveColour(known, properties);
  }

  const oklch = functionBody(text, "oklch");

  if (oklch !== null) {
    const [lightness = 0, chroma = 0, hue = 0] = oklch.split(/\s+/).map(Number);
    const angle = (hue * Math.PI) / 180;

    return {
      rgb: fromOklab([lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)]),
      alpha: 1,
    };
  }

  const mix = functionBody(text, "color-mix");

  if (mix !== null) {
    const [space, first = "", second = ""] = splitArguments(mix);

    if (space !== "in oklab") throw new Error(`Unsupported colour space in ${text}`);

    const stop = (part: string) => {
      const match = /^(.*?)(?:\s+(\d+(?:\.\d+)?)%)?$/.exec(part);

      return { colour: resolveColour(match?.[1] ?? part, properties), share: match?.[2] };
    };

    const a = stop(first);
    const b = stop(second);
    const shareA = a.share === undefined ? 1 - Number(b.share ?? 50) / 100 : Number(a.share) / 100;
    const shareB = b.share === undefined ? 1 - shareA : Number(b.share) / 100;

    // color-mix interpolates premultiplied colours, so a transparent stop only lowers alpha.
    const alpha = a.colour.alpha * shareA + b.colour.alpha * shareB;
    const labA = toOklab(a.colour.rgb);
    const labB = toOklab(b.colour.rgb);

    const channel = (index: 0 | 1 | 2) =>
      alpha === 0
        ? 0
        : (labA[index] * a.colour.alpha * shareA + labB[index] * b.colour.alpha * shareB) / alpha;

    return { rgb: fromOklab([channel(0), channel(1), channel(2)]), alpha };
  }

  throw new Error(`Unsupported colour ${text}`);
}

/** A colour with alpha laid over an opaque one, as the reader sees it. */
export function composite(top: Colour, under: Rgb): Rgb {
  const mix = (index: 0 | 1 | 2) => top.rgb[index] * top.alpha + under[index] * (1 - top.alpha);

  return [mix(0), mix(1), mix(2)];
}
