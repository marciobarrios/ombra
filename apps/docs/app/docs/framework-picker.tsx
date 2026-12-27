"use client";

import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

/** A gallery in each framework: a tab per framework, with its command and its file. */
export function FrameworkPicker({
  options,
}: {
  options: readonly { name: string; content: ReactNode }[];
}) {
  return (
    <Tabs.Root defaultValue={options[0]?.name}>
      <Tabs.List
        aria-label="Framework"
        className="grid grid-cols-3 gap-1 rounded-xl bg-foreground/[0.05] p-1 sm:grid-cols-5"
      >
        {options.map((option) => (
          <Tabs.Tab
            key={option.name}
            value={option.name}
            className="min-h-12 rounded-lg text-[0.9375rem] text-foreground/70 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-active:bg-foreground data-active:font-medium data-active:text-background data-active:hover:text-background"
          >
            {option.name}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {options.map((option) => (
        <Tabs.Panel key={option.name} value={option.name} tabIndex={-1} className="mt-4">
          {option.content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
