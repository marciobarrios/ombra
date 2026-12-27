import Link from "next/link";

import { frameworks } from "../../lib/frameworks";

/** The same guide for each framework, on the pages that are one of them. */
export function FrameworkNav({ path }: { path: string }) {
  if (!frameworks.some((framework) => framework.path === path)) return null;

  return (
    <nav aria-label="Framework" className="mt-7">
      <ul className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-foreground/[0.05] p-1">
        {frameworks.map((framework) => {
          const active = framework.path === path;

          return (
            <li key={framework.name}>
              <Link
                href={framework.path}
                aria-current={active ? "true" : undefined}
                className={`flex min-h-10 items-center rounded-lg px-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  active
                    ? "bg-background font-medium text-foreground shadow-xs dark:bg-foreground/15"
                    : "text-foreground/70 hover:text-foreground"
                }`}
              >
                {framework.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
