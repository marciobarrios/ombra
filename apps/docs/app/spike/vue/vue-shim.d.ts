// The docs app's TypeScript reads `.vue` files as components; `vue-tsc` checks what is in them.
declare module "*.vue" {
  import type { Component } from "vue";

  const component: Component;

  export default component;
}
