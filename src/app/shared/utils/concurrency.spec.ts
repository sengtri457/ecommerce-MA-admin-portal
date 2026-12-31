import { describe, it, expect, vi } from 'vitest';
import { mapWithConcurrency } from './concurrency';

describe('mapWithConcurrency', () => {
  it('bounds active workers to the configured concurrency limit and preserves order', async () => {
    let active = 0;
    let peak = 0;

    const results = await mapWithConcurrency(
      [1, 2, 3, 4, 5, 6],
      2,
      async (num) => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 10));
        active--;
        return num * 10;
      },
    );

    expect(peak).toBeLessThanOrEqual(2);
    expect(results).toEqual([10, 20, 30, 40, 50, 60]);
  });

  it('returns empty array for empty input', async () => {
    const results = await mapWithConcurrency([], 4, async () => 'x');
    expect(results).toEqual([]);
  });

  it('rejects immediately without calling worker when AbortSignal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const worker = vi.fn().mockResolvedValue('ok');

    await expect(mapWithConcurrency([1, 2, 3], 2, worker, controller.signal)).rejects.toThrowError(
      /aborted/i,
    );
    expect(worker).not.toHaveBeenCalled();
  });

  it('stops scheduling queued work and forwards AbortSignal when aborted mid-flight', async () => {
    const controller = new AbortController();
    const started: number[] = [];
    const seenSignals: Array<AbortSignal | undefined> = [];

    await expect(
      mapWithConcurrency(
        [1, 2, 3, 4, 5],
        1,
        async (item, _index, signal) => {
          started.push(item);
          seenSignals.push(signal);
          if (item === 2) {
            controller.abort();
          }
          await new Promise((r) => setTimeout(r, 5));
          return item;
        },
        controller.signal,
      ),
    ).rejects.toThrowError(/aborted/i);

    expect(started).toEqual([1, 2]);
    expect(seenSignals).toEqual([controller.signal, controller.signal]);
  });
});
