import { exampleUses, examplesInOrder } from "../../lib/example-catalog";
import { exampleGuide, guidePath } from "../../lib/guides";
import { ExampleBrowser } from "./example-browser";
import { ExampleCover } from "./example-cover";

export function ExampleCards({ limit, label }: { limit?: number; label: string }) {
  const cards = examplesInOrder.flatMap((name) => {
    const guide = exampleGuide(name);

    if (!guide) return [];

    return {
      name,
      path: guidePath(guide),
      title: guide.title,
      description: guide.description,
      cover: <ExampleCover name={name} />,
    };
  });

  return (
    <ExampleBrowser
      cards={cards}
      uses={exampleUses}
      label={label}
      {...(limit === undefined ? {} : { limit })}
    />
  );
}
