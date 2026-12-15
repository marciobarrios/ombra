"use client";

import { Tabs } from "@base-ui/react/tabs";
import { Sparkles } from "lucide-react";
import { useReducer } from "react";

import type { AgentPrompt } from "../../lib/agent-prompts";
import { tabClassName, tabIndicatorClassName, tabListClassName } from "./code-tabs";
import { CopyButton } from "./copy-button";

type PickerState = { framework: string };

type PickerAction = { type: "framework-selected"; framework: string };

function pickerReducer(state: PickerState, action: PickerAction): PickerState {
  switch (action.type) {
    case "framework-selected":
      return state.framework === action.framework ? state : { framework: action.framework };
  }
}

/**
 * A prompt to paste into a coding agent: a framework picker, the Copy prompt button, and the
 * prompt text exactly as Copy writes it.
 */
export function PromptPanel({
  prompt,
  className,
  headerClassName,
}: {
  prompt: AgentPrompt;
  className: string;
  headerClassName: string;
}) {
  const first = prompt.variants[0]?.framework ?? "";
  const [state, dispatch] = useReducer(pickerReducer, { framework: first });

  const selected =
    prompt.variants.find((variant) => variant.framework === state.framework) ?? prompt.variants[0];

  const id = prompt.title.toLowerCase().replaceAll(" ", "-");

  return (
    <section aria-labelledby={id} className={className}>
      <Tabs.Root
        value={selected?.framework}
        onValueChange={(value) => {
          const variant = prompt.variants.find((entry) => entry.framework === value);

          if (variant) dispatch({ type: "framework-selected", framework: variant.framework });
        }}
      >
        <div className={`${headerClassName} flex-wrap`}>
          <div className="flex min-w-0 items-center gap-2 pl-1">
            <Sparkles aria-hidden="true" className="size-4 shrink-0 text-brand" />
            <h3 id={id} className="text-sm font-medium">
              {prompt.title}
            </h3>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <Tabs.List aria-label="Framework" className={tabListClassName}>
              {prompt.variants.map((variant) => (
                <Tabs.Tab
                  key={variant.framework}
                  value={variant.framework}
                  className={tabClassName}
                >
                  {variant.framework}
                </Tabs.Tab>
              ))}
              <Tabs.Indicator className={tabIndicatorClassName} />
            </Tabs.List>
            {selected ? <CopyButton text={selected.text} variant="prompt" /> : null}
          </div>
        </div>
        {prompt.variants.map((variant) => (
          <Tabs.Panel key={variant.framework} value={variant.framework}>
            <pre
              data-agent-prompt={id}
              tabIndex={0}
              aria-label={`${prompt.title} text`}
              className="px-4 py-4 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-foreground/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:text-[13px] sm:leading-6"
            >
              {variant.text}
            </pre>
          </Tabs.Panel>
        ))}
      </Tabs.Root>
    </section>
  );
}
