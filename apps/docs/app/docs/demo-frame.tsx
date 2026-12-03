"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

import { CodeTabs, tabClassName, tabIndicatorClassName } from "./code-tabs";
import type { CodeTab } from "./code-tabs";

/**
 * The live demo, with a switch to the files it renders. Preview stays mounted while the code
 * shows, so the demo keeps its state.
 */
export function DemoFrame({
  demo,
  files,
  className,
  headerClassName,
}: {
  demo: ReactNode;
  files: readonly CodeTab[];
  className: string;
  headerClassName: string;
}) {
  return (
    <Tabs.Root defaultValue="preview" className={className}>
      <div className={headerClassName}>
        <Tabs.List aria-label="Demo" className="relative flex h-11 items-stretch gap-1">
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
      <Tabs.Panel value="code">
        <CodeTabs
          label="Files"
          tabs={files}
          className=""
          headerClassName={headerClassName}
          scrollClassName="max-h-[32rem] overflow-y-auto"
        />
      </Tabs.Panel>
    </Tabs.Root>
  );
}
