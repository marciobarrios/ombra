import { setAttributes } from "../../../../../registry/web/src/attributes";
import type { Attributes } from "../../../../../registry/web/src/attributes";

export function create<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Attributes = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);

  setAttributes(node, attributes);
  node.append(...children);

  return node;
}

/** A 20 by 20 line icon. */
export function icon(path: string, className = "size-5"): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");

  setAttributes(svg, { viewBox: "0 0 20 20", class: className, "aria-hidden": "true" });
  setAttributes(line, {
    d: path,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.6,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  });
  svg.append(line);

  return svg;
}
