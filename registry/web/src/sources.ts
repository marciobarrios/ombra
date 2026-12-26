import type { OmbraElement } from "./ombra-element";

/**
 * The elements a list keeps in its `<template>`, by their `item-id`. It reads the template again for
 * an item it does not know, so a page can add one there while the viewer is open.
 */
export function templateSources(list: OmbraElement, tag: "ombra-slide" | "ombra-thumbnail") {
  const template = list.querySelector("template");
  const sources = new Map<string, HTMLElement>();

  const read = () => {
    for (const source of template?.content.querySelectorAll(tag) ?? []) {
      const itemId = source.getAttribute("item-id");

      if (itemId !== null) sources.set(itemId, source);
    }
  };

  read();

  return (itemId: string): HTMLElement | undefined => {
    // Taken out of the template, it may have a replacement there.
    if (!sources.get(itemId)?.parentNode) read();

    return sources.get(itemId);
  };
}

/** Copies what an element of a template holds, so its images load. */
export function copyContent(source: Element | null | undefined): Node[] {
  return [...(source?.childNodes ?? [])].map((node) => document.importNode(node, true));
}

/**
 * Puts elements in a parent in order, ahead of `end`. One that stays is never moved while the order
 * holds, since that would drop its scroll snap and reload its image. Each new element goes before
 * the next one that stayed.
 */
export function arrange(parent: Element, elements: readonly HTMLElement[], end: Node | null) {
  let next = end;

  for (const element of [...elements].reverse()) {
    if (element.parentNode !== parent || element.nextSibling !== next) {
      parent.insertBefore(element, next);
    }

    next = element;
  }
}
