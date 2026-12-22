/** Null and false leave an attribute out, and true writes it empty. */
type Attributes = Readonly<Record<string, string | number | boolean | null>>;

/** Writes the attributes that changed. */
export function setAttributes(node: Element, attributes: Attributes) {
  for (const [name, value] of Object.entries(attributes)) {
    const text = value === true ? "" : String(value);

    if (value === null || value === false) node.removeAttribute(name);
    else if (node.getAttribute(name) !== text) node.setAttribute(name, text);
  }
}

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
