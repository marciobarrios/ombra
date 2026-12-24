import { expect, test } from "@playwright/test";
import { createRenderer, defineComponent, h, nextTick, shallowRef } from "vue";

import { provideEffects, useEffects } from "../src/effects.ts";

// The core's contracts need each part's effects to run before its ancestors' (viewer.ts).

/** A renderer that draws nothing, so these need no DOM. */
const { createApp } = createRenderer<object, object>({
  insert: () => {},
  remove: () => {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText: () => {},
  setElementText: () => {},
  parentNode: () => ({}),
  nextSibling: () => null,
  patchProp: () => {},
});

function mountParts() {
  const log: string[] = [];
  const value = shallowRef(0);
  const other = shallowRef(0);
  const shown = shallowRef(true);

  const track = (name: string, effect: ReturnType<typeof useEffects>) =>
    effect(
      () => [value.value],
      () => {
        log.push(name);

        return () => log.push(`${name} cleanup`);
      },
    );

  const Child = defineComponent(() => {
    const effect = useEffects();

    track("child first", effect);
    track("child second", effect);

    return () => h("p");
  });

  const Parent = defineComponent(() => {
    track("parent", useEffects());

    return () => (shown.value ? h(Child) : null);
  });

  const Root = defineComponent(() => {
    track("root", provideEffects());

    return () => h("div", { title: other.value }, h(Parent));
  });

  const app = createApp(Root);

  app.mount({});

  /** What ran since the last call. */
  const ran = async () => {
    await nextTick();

    return log.splice(0);
  };

  return { app, value, other, shown, ran };
}

test("runs a part's effects before its ancestors', each part's in order", async () => {
  const { value, ran } = mountParts();

  expect(await ran()).toEqual(["child first", "child second", "parent", "root"]);

  value.value += 1;

  expect(await ran()).toEqual([
    "child first cleanup",
    "child first",
    "child second cleanup",
    "child second",
    "parent cleanup",
    "parent",
    "root cleanup",
    "root",
  ]);
});

test("runs an effect again only for a change to its deps", async () => {
  const { value, other, ran } = mountParts();

  await ran();
  other.value += 1;

  expect(await ran()).toEqual([]);

  // Back to the same value before the render.
  value.value = 1;
  value.value = 0;

  expect(await ran()).toEqual([]);
});

test("cleans up once as a part unmounts, and never runs it again", async () => {
  const { app, value, shown, ran } = mountParts();

  await ran();
  shown.value = false;

  expect(await ran()).toEqual(["child first cleanup", "child second cleanup"]);

  value.value += 1;

  expect(await ran()).toEqual(["parent cleanup", "parent", "root cleanup", "root"]);

  app.unmount();

  expect((await ran()).sort()).toEqual(["parent cleanup", "root cleanup"]);
});
