"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

import { tabClassName, tabIndicatorClassName, tabListClassName } from "./code-tabs";

/**
 * The live demo, with a switch to the files it renders. Preview stays mounted while the code
 * shows, so the demo keeps its state.
 */
export function DemoFrame({
  demo,
  code,
  className,
  headerClassName,
}: {
  demo: ReactNode;
  /** The files, already rendered on the server. */
  code: ReactNode;
  className: string;
  headerClassName: string;
}) {
  return (
    <Tabs.Root defaultValue="preview" className={className}>
      <div className={headerClassName}>
        <Tabs.List aria-label="Demo" className={tabListClassName}>
          <Tabs.Tab value="preview" className={tabClassName}>
            Preview
          </Tabs.Tab>
          <Tabs.Tab value="code" className={tabClassName}>
            Code
          </Tabs.Tab>
          <Tabs.Indicator className={tabIndicatorClassName} />
        </Tabs.List>
      </div>
      <Tabs.Panel
        value="preview"
        keepMounted
        className="p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:p-6"
      >
        {demo}
      </Tabs.Panel>
      <Tabs.Panel value="code">{code}</Tabs.Panel>
    </Tabs.Root>
  );
}
