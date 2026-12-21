import { targetNumber, targetNumberRanges } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  deckFor,
  FEEDBACK_MS,
  initRun,
  PUZZLE_MS,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  scoreOf,
  summarize,
} from './logic';
import { difficulty, summaryOf } from './solver';

const tick = (now: number): RunAction => ({ type: 'tick', now });

function started(mode = 'twenty-four', seed = 7): [RunState, number] {
  const now = COUNTDOWN_MS + 1000;
  return [runReducer(initRun(mode, seed, 1000), tick(now)), now];
}

function expectAccepted(s: RunState, mode: string, elapsed: number) {
  const result = resultOf(s);
  expect(result).not.toBeNull();
  expect(targetNumber.result.safeParse(result).success).toBe(true);
  expect(targetNumber.check?.(result as never, mode, elapsed)).toEqual([]);
  expect(targetNumber.score(result as never, mode)).toBe(scoreOf(s));
  return result;
}

describe('the deck', () => {
  for (const mode of ['twenty-four', 'mixed'])
    it(`${mode}: ten solvable puzzles in range, harder as the run goes, over 200 seeds`, () => {
      const {
        numbers: [lo, hi],
        target: [tlo, thi],
      } = targetNumberRanges(mode);
      const problems: string[] = [];
      const fail = (seed: number, what: string) => {
        if (problems.length < 10) problems.push(`seed ${seed}: ${what}`);
      };
      let rising = 0;
      for (let seed = 0; seed < 200; seed++) {
        const deck = deckFor(mode, seed);
        if (deck.length !== 10) fail(seed, `${deck.length} puzzles`);
        let prev = Number.NEGATIVE_INFINITY;
        for (const p of deck) {
          const label = `${p.numbers} -> ${p.target}`;
          if (p.numbers.length !== 4) fail(seed, `${label}: not four numbers`);
          if (p.numbers.some((n) => !Number.isInteger(n) || n < lo || n > hi))
            fail(seed, `${label}: a number out of range`);
          if (p.target < tlo || p.target > thi) fail(seed, `${label}: target out of range`);
          const summary = summaryOf(p.numbers, p.target);
          if (summary.count === 0) fail(seed, `${label}: no solution`);
          if (p.difficulty !== difficulty(summary)) fail(seed, `${label}: wrong grade`);
          if (p.difficulty < prev) fail(seed, `${label}: easier than the one before`);
          prev = p.difficulty;
        }
        if ((deck[9]?.difficulty ?? 0) > (deck[0]?.difficulty ?? 0)) rising++;
      }
      expect(problems).toEqual([]);
      expect(rising).toBeGreaterThan(190);
    });
});

describe('the run', () => {
  it('the clock runs out on each puzzle, and a whole run of timeouts is accepted', () => {
    let [s, now] = started('mixed', 3);
    s = runReducer(s, tick(now + 30_400));
    expect(s.frame).toBe(30);
    s = runReducer(s, tick(now + PUZZLE_MS + FEEDBACK_MS + 50));
    expect(s.puzzles[0]).toMatchObject({ ending: 'timeout', ms: PUZZLE_MS });
    expect([s.phase, s.index, s.phaseAt]).toEqual(['puzzle', 1, now + PUZZLE_MS + FEEDBACK_MS]);
    for (let i = 1; i < 10; i++) {
      now = s.phaseAt;
      s = runReducer(s, tick(now + PUZZLE_MS));
      expect(s.phase).toBe('feedback');
      s = runReducer(s, tick(now + PUZZLE_MS + FEEDBACK_MS));
    }
    expect(s.phase).toBe('over');
    const result = expectAccepted(s, 'mixed', s.phaseAt);
    expect(result?.puzzles.every((p) => p.ending === 'timeout')).toBe(true);
    expect(scoreOf(s)).toBe(0);
    const sum = summarize(result as never);
    expect(sum.missed).toBe(10);
    for (const p of sum.puzzles) expect(p.expression).toMatch(new RegExp(` = ${p.target}$`));
  });
});
