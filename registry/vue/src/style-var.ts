import type { Directive } from "vue";

/**
 * `v-style-var="['--name', value]"` sets a custom property on the element. It writes through
 * CSSOM, which a strict style CSP allows, and not a `style` attribute (MAR-85, MAR-593).
 */
export const vStyleVar: Directive<HTMLElement, readonly [name: `--${string}`, value: string]> = {
  beforeMount: (element, { value: [name, value] }) => {
    element.style.setProperty(name, value);
  },
  beforeUpdate: (element, { value: [name, value] }) => {
    element.style.setProperty(name, value);
  },
};
