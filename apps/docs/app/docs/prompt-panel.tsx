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

/** The prompt text exactly as Copy writes it. A long one scrolls, so the page goes on below it. */
function PromptText({ id, text, height }: { id: string; text: string; height: string }) {
  return (
    <div className="relative">
      <pre
        data-agent-prompt={id}
        tabIndex={0}
        aria-label="Prompt text"
        className={`${height} overflow-y-auto px-4 pt-4 pb-10 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-foreground/70 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:text-[13px] sm:leading-6`}
      >
        {text}
      </pre>
      {/* Says the prompt goes on below the fold. The bottom padding lets the last line clear it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-card to-transparent"
      />
    </div>
  );
}

/**
 * A prompt to paste into a coding agent: the Copy prompt button, the text, and a framework
 * picker when the prompt has more than one variant.
 */
export function PromptPanel({
  prompt,
  className,
  headerClassName,
  height = "max-h-[26rem]",
}: {
  prompt: AgentPrompt;
  className: string;
  headerClassName: string;
  /** The tallest the text gets before it scrolls. */
  height?: string;
}) {
  const first = prompt.variants[0]?.framework ?? "";
  const [state, dispatch] = useReducer(pickerReducer, { framework: first });

  const selected =
    prompt.variants.find((variant) => variant.framework === state.framework) ?? prompt.variants[0];

  const picks = prompt.variants.length > 1;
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
        {/* On a phone the picker takes a row of its own, below the title and the button. */}
        <div className={`${headerClassName} flex-wrap ${picks ? "pt-2 sm:pt-0" : ""}`}>
          <div className="flex min-w-0 items-center gap-2 pl-1 max-sm:flex-1">
            <Sparkles aria-hidden="true" className="size-4 shrink-0 text-brand" />
            <h3 id={id} className="min-w-0 text-sm font-medium">
              {prompt.title}
            </h3>
          </div>
          <div className="contents min-w-0 items-center gap-3 sm:flex">
            {picks ? (
              <Tabs.List
                aria-label="Framework"
                className={`${tabListClassName} order-last w-full sm:order-none sm:w-auto`}
              >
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
            ) : null}
            {selected ? <CopyButton text={selected.text} variant="prompt" /> : null}
          </div>
        </div>
        {picks ? (
          prompt.variants.map((variant) => (
            <Tabs.Panel key={variant.framework} value={variant.framework} tabIndex={-1}>
              <PromptText id={id} text={variant.text} height={height} />
            </Tabs.Panel>
          ))
        ) : (
          <PromptText id={id} text={selected?.text ?? ""} height={height} />
        )}
      </Tabs.Root>
    </section>
  );
}
