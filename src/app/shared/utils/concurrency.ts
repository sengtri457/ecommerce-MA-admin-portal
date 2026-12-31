function createAbortError(): Error {
  const err = new Error('Operation was aborted');
  err.name = 'AbortError';
  return err;
}

/**
 * Executes async work over `items` with a bounded worker pool and `AbortSignal` cancellation.
 * Preserves input ordering in the returned array and stops scheduling new tasks immediately on abort.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number, signal?: AbortSignal) => Promise<R>,
  signal?: AbortSignal,
): Promise<R[]> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  if (items.length === 0) {
    return [];
  }

  const limit = Math.max(1, Math.min(Math.floor(concurrency) || 1, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (true) {
      if (signal?.aborted) {
        throw createAbortError();
      }
      const currentIndex = nextIndex++;
      if (currentIndex >= items.length) {
        return;
      }
      results[currentIndex] = await worker(items[currentIndex], currentIndex, signal);
    }
  }

  const workers: Promise<void>[] = [];
  for (let i = 0; i < limit; i++) {
    workers.push(runWorker());
  }

  await Promise.all(workers);

  if (signal?.aborted) {
    throw createAbortError();
  }

  return results;
}
