import { RecipesBench } from "./recipes-bench";

/**
 * Every gallery recipe on one page. `/spike/svelte?bench=recipes` shows the same ones in Svelte, and
 * a spec compares the two (MAR-744).
 */
export default function RecipesPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      <h1 className="text-2xl text-foreground">Gallery recipes</h1>
      <RecipesBench />
    </main>
  );
}
