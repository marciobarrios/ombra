"use client";

import Link from "next/link";
import { useReducer } from "react";
import type { ReactNode } from "react";

export type ExampleCard = {
  name: string;
  path: string;
  title: string;
  description: string;
  cover: ReactNode;
};

export type ExampleUse = { id: string; label: string; examples: readonly string[] };

type BrowserState = { use: string | null };

type BrowserEvent = { type: "use-picked"; use: string } | { type: "use-cleared" };

function browserReducer(state: BrowserState, event: BrowserEvent): BrowserState {
  switch (event.type) {
    case "use-picked":
      return state.use === event.use ? state : { use: event.use };
    case "use-cleared":
      return state.use === null ? state : { use: null };
  }
}

function UseButton({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="min-h-11 cursor-pointer rounded-full bg-foreground/[0.06] px-4 text-[0.9375rem] transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-pressed:bg-foreground aria-pressed:text-background"
    >
      {children}
    </button>
  );
}

/** The examples as cards, narrowed to what the reader is building. */
export function ExampleBrowser({
  cards,
  uses,
  limit,
  label,
}: {
  cards: readonly ExampleCard[];
  uses: readonly ExampleUse[];
  /** How many cards show while nothing is picked. All of them without it. */
  limit?: number;
  /** What the buttons answer, such as "What are you building?". */
  label: string;
}) {
  const [state, dispatch] = useReducer(browserReducer, { use: null });
  const use = uses.find((entry) => entry.id === state.use);

  const shown = use
    ? use.examples.flatMap((name) => cards.find((card) => card.name === name) ?? [])
    : cards.slice(0, limit);

  return (
    <div>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        <UseButton pressed={!use} onClick={() => dispatch({ type: "use-cleared" })}>
          Everything
        </UseButton>
        {uses.map((entry) => (
          <UseButton
            key={entry.id}
            pressed={entry === use}
            onClick={() => dispatch({ type: "use-picked", use: entry.id })}
          >
            {entry.label}
          </UseButton>
        ))}
      </div>
      <p role="status" className="sr-only">
        {use ? `${use.label}: ${shown.length} examples` : ""}
      </p>
      <ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-3">
        {shown.map((card) => (
          <li key={card.name}>
            <Link
              href={card.path}
              className="group/card block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
            >
              {card.cover}
              <span className="mt-2.5 block text-[0.9375rem] leading-5 font-medium sm:mt-3 sm:text-base">
                {card.title}
              </span>
              <span className="mt-0.5 hidden text-sm sm:line-clamp-2 leading-6 text-foreground/70">
                {card.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
