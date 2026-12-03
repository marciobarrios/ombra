"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useReducer } from "react";
import type { ReactNode } from "react";

import { CopyButton } from "./copy-button";

export type CodeTab = {
  /** The tab's label: a package manager or a file name. */
  name: string;
  /** What the copy button writes. */
  text: string;
  /** The same text, already highlighted on the server. */
  code: ReactNode;
};

export const tabClassName =
  "shrink-0 px-2 font-mono text-xs whitespace-nowrap text-foreground/70 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand data-active:text-foreground";

export const tabIndicatorClassName =
  "absolute bottom-[-1px] left-(--active-tab-left) h-px w-(--active-tab-width) bg-foreground transition-[left,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

const codeClassName =
  "code-tokens overflow-x-auto px-4 py-3.5 font-mono text-[13px] leading-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand";

type TabsState = { name: string };

type TabsAction = { type: "tab-selected"; name: string };

function tabsReducer(state: TabsState, action: TabsAction): TabsState {
  switch (action.type) {
    case "tab-selected":
      return state.name === action.name ? state : { name: action.name };
  }
}

/**
 * Code in tabs, with the copy button for the selected one: the install command per package
 * manager, or an example's files. A single entry shows its name instead of a tab.
 */
export function CodeTabs({
  label,
  tabs,
  className,
  headerClassName,
  scrollClassName = "",
}: {
  /** Names the tab list for assistive technology. */
  label: string;
  tabs: readonly CodeTab[];
  className: string;
  headerClassName: string;
  /** Extra classes for each code panel, such as a maximum height. */
  scrollClassName?: string;
}) {
  const [state, dispatch] = useReducer(tabsReducer, { name: tabs[0]?.name ?? "" });
  const selected = tabs.find((tab) => tab.name === state.name) ?? tabs[0];
  const only = tabs.length === 1 ? tabs[0] : undefined;

  if (only) {
    return (
      <figure className={className}>
        <figcaption className={headerClassName}>
          <span className="truncate pl-1 font-mono text-xs text-foreground/70">{only.name}</span>
          <CopyButton text={only.text} variant="code" />
        </figcaption>
        <pre tabIndex={0} className={`${codeClassName} ${scrollClassName}`}>
          <code>{only.code}</code>
        </pre>
      </figure>
    );
  }

  return (
    <Tabs.Root
      value={state.name}
      onValueChange={(value) => {
        const tab = tabs.find((entry) => entry.name === value);

        if (tab) dispatch({ type: "tab-selected", name: tab.name });
      }}
      className={className}
    >
      <div className={headerClassName}>
        <Tabs.List
          aria-label={label}
          className="relative flex h-11 min-w-0 items-stretch gap-1 overflow-x-auto [scrollbar-width:none]"
        >
          {tabs.map((tab) => (
            <Tabs.Tab key={tab.name} value={tab.name} className={tabClassName}>
              {tab.name}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator className={tabIndicatorClassName} />
        </Tabs.List>
        {selected ? <CopyButton text={selected.text} variant="code" /> : null}
      </div>
      {tabs.map((tab) => (
        <Tabs.Panel
          key={tab.name}
          value={tab.name}
          className={`${codeClassName} ${scrollClassName}`}
        >
          <pre>
            <code>{tab.code}</code>
          </pre>
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
