import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deliveryOf,
  dropUnsaved,
  keepUnsaved,
  UNSAVED_LIMIT,
  type UnsavedRun,
  unsavedRuns,
} from './unsaved';

const items = new Map<string, string>();
let full = false;
beforeEach(() => {
  items.clear();
  full = false;
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error('quota');
        items.set(k, v);
      },
    },
  });
});

const run = (userId: string, finishedAt: number): UnsavedRun => ({
  clientId: crypto.randomUUID(),
  userId,
  finishedAt,
  run: {
    kind: 'game',
    body: { game: 'digit-span', mode: 'forward', result: {}, elapsedMs: 1 },
  },
});
const times = (userId: string) => unsavedRuns(userId).map((r) => r.finishedAt);

describe('runs waiting to be saved', () => {
  it('belong to the user who played them, whatever is stored under another’s key', () => {
    keepUnsaved(run('a', 1));
    keepUnsaved(run('b', 2));
    expect([times('a'), times('b'), times('c')]).toEqual([[1], [2], []]);
    const [theirs] = [...items.values()];
    items.set('ipp:unsaved-runs:c', theirs ?? '');
    expect(times('c')).toEqual([]);
  });

  it('are kept once each, oldest first, up to a limit, past anything unreadable', () => {
    const [late, early] = [run('a', 20), run('a', 10)];
    for (const r of [late, early, late]) keepUnsaved(r);
    expect(times('a')).toEqual([10, 20]);
    dropUnsaved(late);
    expect(times('a')).toEqual([10]);
    for (let i = 0; i < UNSAVED_LIMIT; i++) keepUnsaved(run('a', 100 + i));
    expect(times('a')).toHaveLength(UNSAVED_LIMIT);
    expect(times('a')[0]).toBe(100);
    items.set('ipp:unsaved-runs:a', JSON.stringify([null, { clientId: 'x' }, early]));
    expect(times('a')).toEqual([10]);
  });

  it('last as long as the page where the browser stores nothing', () => {
    full = true;
    const r = run('a', 5);
    keepUnsaved(r);
    expect(times('a')).toEqual([5]);
    dropUnsaved(r);
    expect(times('a')).toEqual([]);
  });

  it('never claim to have ended in the future', () => {
    expect(deliveryOf(run('a', 5000), 4000).finishedAgoMs).toBe(0);
    expect(deliveryOf(run('a', 5000), 9000).finishedAgoMs).toBe(4000);
  });
});
