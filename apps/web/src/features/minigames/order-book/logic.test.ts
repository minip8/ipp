import { orderBook, orderBookFindArbitrage, orderBookRules } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  FEEDBACK_MS,
  initRun,
  MULTIPLES_FROM,
  profitablePositions,
  puzzleAt,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  SMALL_UNTIL,
  scoreOf,
} from './logic';

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const SEEDS = 300;

function tapsFor(position: readonly number[]): RunAction[] {
  return position.flatMap((q, index) =>
    Array.from({ length: Math.abs(q) }, (): RunAction => ({ type: q > 0 ? 'buy' : 'sell', index })),
  );
}

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

function answer(s: RunState, now: number): [RunState, number] {
  const found = s.puzzle && orderBookFindArbitrage(s.puzzle.instruments);
  let next = found
    ? play(s, ...tapsFor(found.position), { type: 'submit', now })
    : runReducer(s, { type: 'none', now });
  expect(next.phase).toBe('feedback');
  now += FEEDBACK_MS;
  next = runReducer(next, tick(now));
  return [next, now];
}

const valid = (s: RunState, mode: string) => {
  const result = resultOf(s);
  expect(orderBook.result.safeParse(result).success).toBe(true);
  expect(orderBook.check?.(result as never, mode, 0)).toEqual([]);
  expect(orderBook.score(result as never, mode)).toBe(scoreOf(s));
  return result;
};

describe('puzzles', () => {
  for (const mode of ['standard', 'sprint']) {
    it(`${mode}: every puzzle over ${SEEDS} seeds is what it claims, in sane quotes`, () => {
      const { puzzles } = orderBookRules(mode);
      let none = 0;
      let count = 0;
      const sizes = new Map<number, Set<number>>();
      for (let seed = 1; seed <= SEEDS; seed++)
        for (let i = 0; i < puzzles; i++) {
          const p = puzzleAt(seed * 7919, i, mode);
          count++;
          const found = profitablePositions(p.instruments);
          expect(found.length > 0, `seed ${seed} puzzle ${i}`).toBe(p.arbitrage);
          if (!p.arbitrage) none++;
          for (const ins of p.instruments) {
            expect(ins.bid).toBeGreaterThan(0);
            expect(ins.ask).toBeGreaterThan(ins.bid);
          }
          if (p.arbitrage) {
            const bundles = p.instruments.map((_, k) => k).slice(p.products);
            const signs = bundles.map((k) => new Set(found.map((q) => Math.sign(q[k] ?? 0))));
            expect(signs.some((s) => s.size === 1 && !s.has(0))).toBe(true);
            const best = orderBookFindArbitrage(p.instruments);
            expect(best && best.cash >= 1).toBe(true);
          }
          expect(
            orderBook.result.safeParse({
              puzzles: [
                {
                  instruments: p.instruments,
                  ending: 'skipped',
                  position: null,
                  wrongOpen: 0,
                  wrongLoss: 0,
                  wrongNone: 0,
                  ms: 0,
                },
              ],
            }).success,
          ).toBe(true);
          const n = p.instruments.length;
          const multiple = p.instruments.some((ins) => ins.counts.some((c) => c > 1));
          if (!sizes.has(i)) sizes.set(i, new Set());
          sizes.get(i)?.add(n * 10 + (multiple ? 1 : 0));
        }
      const share = none / count;
      const expected = mode === 'sprint' ? 1 / 6 : 1 / 5;
      expect(share).toBeGreaterThan(expected - 0.03);
      expect(share).toBeLessThan(expected + 0.03);
      for (const [i, seen] of sizes) {
        if (mode === 'sprint' || i < SMALL_UNTIL) expect([...seen]).toEqual([30]);
        else {
          for (const v of seen) expect([40, 50, 41, 51]).toContain(v);
          if (i < MULTIPLES_FROM) expect([...seen].every((v) => v % 10 === 0)).toBe(true);
          else expect(seen.has(41) || seen.has(51)).toBe(true);
          expect(seen.has(40) || seen.has(41)).toBe(true);
          expect(seen.has(50) || seen.has(51)).toBe(true);
        }
      }
    });
  }
});

describe('the run', () => {
  for (const mode of ['standard', 'sprint']) {
    it(`${mode}: answering every puzzle by the search scores them all`, () => {
      for (const seed of [1, 42, 777]) {
        let s = started(mode, seed);
        let now = COUNTDOWN_MS;
        while (s.phase === 'puzzle') [s, now] = answer(s, now + 2000);
        expect(s.phase).toBe('over');
        const result = valid(s, mode);
        expect(result?.puzzles).toHaveLength(orderBookRules(mode).puzzles);
        expect(scoreOf(s)).toBe(orderBookRules(mode).puzzles);
        expect(result?.puzzles.every((p) => p.ms === 2000)).toBe(true);
      }
    });
  }
});
