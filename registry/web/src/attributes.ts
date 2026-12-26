/** Null and false leave an attribute out, and true writes it empty. */
export type Attributes = Readonly<Record<string, string | number | boolean | null>>;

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
  attributes: Attributes,
): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);

  setAttributes(node, attributes);

  return node;
}
