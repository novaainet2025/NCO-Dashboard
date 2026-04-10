/**
 * Promise Pool - Concurrent promise execution with limit
 *
 * Executes promises in parallel with a maximum concurrency limit
 */

export async function promisePool<T>(
  items: T[],
  task: (item: T) => Promise<void>,
  concurrency: number
): Promise<void> {
  const results: Promise<void>[] = [];
  const executing: Promise<void>[] = [];

  for (const item of items) {
    const promise = task(item).then(() => {
      executing.splice(executing.indexOf(promise), 1);
    });

    results.push(promise);
    executing.push(promise);

    if (executing.length >= concurrency) {
      await Promise.race(executing);
    }
  }

  await Promise.all(results);
}
