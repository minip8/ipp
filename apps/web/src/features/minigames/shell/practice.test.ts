import { MINIGAME_SPECS } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { practiceRows } from '../flanker/logic';
import * as likelihood from '../likelihood/logic';
import * as orderBook from '../order-book/logic';
import { deckOf } from '../shape-code/logic';
import { practiceTrials } from '../task-switch/logic';
import { PRACTICE_ITEMS } from './logic';

const SEEDS = [0, 1, 77, 4_000_000_000];
const modes = (game: keyof typeof MINIGAME_SPECS) => MINIGAME_SPECS[game].modes.map((m) => m.id);

describe('practice', () => {
  it('has enough items in every mode, with every rule among them', () => {
    for (const seed of SEEDS) {
      for (const mode of modes('flanker')) {
        const rows = practiceRows(seed, mode);
        expect(rows).toHaveLength(PRACTICE_ITEMS);
        expect(new Set(rows.map((r) => r.style)).size).toBe(mode === 'rule' ? 2 : 1);
      }
      for (const mode of modes('task-switch'))
        expect(practiceTrials(mode, seed).map((t) => t.task)).toEqual([0, 1, 0]);
      for (const mode of modes('shape-code'))
        expect(deckOf(mode, seed).length).toBeGreaterThanOrEqual(PRACTICE_ITEMS);
      for (const mode of modes('order-book')) {
        let s = orderBook.practiceRun(mode, seed);
        const arbitrage = [];
        for (let i = 0; i < PRACTICE_ITEMS; i++) {
          arbitrage.push(s.puzzle?.arbitrage);
          s = orderBook.practiceReducer(s, { type: 'next' });
        }
        expect(arbitrage[0]).toBe(true);
        expect(arbitrage.filter((a) => !a)).toHaveLength(1);
      }
    }
  });

  it('never ends by itself, however often or late one answers', () => {
    let s = orderBook.practiceRun('sprint', 3);
    for (let i = 0; i < 200; i++) s = orderBook.practiceReducer(s, { type: 'none', now: 1e9 });
    expect(s.phase).toBe('puzzle');
    let l = likelihood.practiceRun('tight', 3);
    l = likelihood.practiceReducer(l, { type: 'skip', now: 1e9 });
    expect(l.phase).toBe('feedback');
    expect(likelihood.lastAnswer(l)?.answer).toBe('skipped');
  });
});
