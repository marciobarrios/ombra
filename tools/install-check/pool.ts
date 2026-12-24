/**
 * Runs `tasks`, `size` at a time, in order. After one fails no other starts, the running ones
 * finish, and the first failure is thrown.
 */
export async function runPool(
  tasks: readonly (() => Promise<void>)[],
  size: number,
): Promise<void> {
  const queue = [...tasks];
  const failures: unknown[] = [];

  const lane = async () => {
    for (let task = queue.shift(); task && failures.length === 0; task = queue.shift()) {
      try {
        await task();
      } catch (error) {
        failures.push(error);
      }
    }
  };

  await Promise.all(Array.from({ length: size }, lane));

  if (failures.length > 0) throw failures[0];
}
