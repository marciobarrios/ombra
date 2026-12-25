/** Splitting the items check: a few installs at a time, and one part of them per CI job. */

export type Shard = { index: number; total: number };

/** Reads `2/3` as the second of three parts. */
export function parseShard(text: string): Shard {
  const [index = 0, total = 0] = /^\d+\/\d+$/.test(text) ? text.split("/").map(Number) : [];

  if (index < 1 || index > total) {
    throw new Error(`--shard must be a part of a total such as 1/3, not ${text}.`);
  }

  return { index, total };
}

/** Every `total`th entry, so the slow library items at the front of the registry spread out. */
export function shardOf<T>(entries: readonly T[], { index, total }: Shard): T[] {
  return entries.filter((_, position) => position % total === index - 1);
}

/**
 * Runs the tasks in order, at most `limit` at a time. After a failure it starts no more, lets the
 * running ones finish, and throws what failed.
 */
export async function runPool(
  tasks: readonly (() => Promise<void>)[],
  limit: number,
): Promise<void> {
  const waiting = [...tasks];
  const errors: unknown[] = [];

  const worker = async () => {
    while (errors.length === 0) {
      const task = waiting.shift();

      if (!task) return;

      try {
        await task();
      } catch (error) {
        errors.push(error);
      }
    }
  };

  await Promise.all(Array.from({ length: limit }, worker));

  if (errors.length === 1) throw errors[0];

  if (errors.length > 1) throw new AggregateError(errors, `${errors.length} checks failed`);
}
