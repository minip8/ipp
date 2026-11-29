import { describe, expect, it } from 'vitest';
import {
  type ArithmeticSprintMissed,
  type ArithmeticSprintResult,
  arithmeticSprint,
  arithmeticSprintMode,
  arithmeticSprintTotals,
  MINIGAME_SPECS,
  minigameScore,
  RecordMinigameRunRequest,
} from '../src';

const miss = (given: string | null = '41'): ArithmeticSprintMissed => ({
  kind: 'multiply',
  text: '6 × 7',
  answer: '42',
  given,
});

const result = (over: Partial<ArithmeticSprintResult> = {}): ArithmeticSprintResult => ({
  byKind: [
    { kind: 'add-subtract', right: 10, wrong: 1, skipped: 0, ms: 40_000 },
    { kind: 'multiply', right: 8, wrong: 2, skipped: 1, ms: 60_000 },
  ],
  missed: [miss(), miss(), miss(), miss(null)],
  endedBy: 'stop',
  playedMs: 120_000,
  ...over,
});

const ok = (r: unknown) => arithmeticSprint.result.safeParse(r).success;
const problems = (r: ArithmeticSprintResult, mode = 'choice-80', elapsedMs = r.playedMs + 3000) =>
  arithmeticSprint.check?.(r, mode, elapsedMs) ?? [];

describe('arithmetic sprint', () => {
  it('scores right minus wrong, skips free, in every mode', () => {
    const r = result();
    expect(arithmeticSprintTotals(r)).toEqual({ right: 18, wrong: 3, skipped: 1, total: 22 });
    for (const mode of ['choice-80', 'choice-60', 'typed-50'])
      expect(arithmeticSprint.score(r, mode)).toBe(15);
    const bad = result({
      byKind: [{ kind: 'fractions', right: 2, wrong: 7, skipped: 3, ms: 50_000 }],
      missed: [],
    });
    expect(minigameScore('arithmetic-sprint', 'typed-50', bad)).toBe(-5);
    expect(MINIGAME_SPECS['arithmetic-sprint']).toBe(arithmeticSprint);
  });

  it('has the clocks and lengths of its modes', () => {
    expect(arithmeticSprintMode('choice-80')).toMatchObject({ questions: 80, clockMs: 480_000 });
    expect(arithmeticSprintMode('choice-60')).toMatchObject({ questions: 60, clockMs: 360_000 });
    expect(arithmeticSprintMode('typed-50')).toMatchObject({ questions: 50, typed: true });
    expect(arithmeticSprint.maxElapsedMs('choice-80')).toBe(483_000);
    expect(arithmeticSprint.maxElapsedMs('typed-50')).toBe(303_000);
  });

  it('bounds what a result may hold', () => {
    expect(ok(result())).toBe(true);
    expect(ok({})).toBe(false);
    expect(ok(result({ byKind: [] }))).toBe(false);
    expect(ok(result({ playedMs: 9 * 60_000 }))).toBe(false);
    expect(ok(result({ endedBy: 'crash' as never }))).toBe(false);
    const k = { kind: 'multiply', right: 1, wrong: 0, skipped: 0, ms: 10 } as const;
    // Kinds once each, in order, each with a question.
    expect(ok(result({ byKind: [k, k] }))).toBe(false);
    expect(ok(result({ byKind: [k, { ...k, kind: 'add-subtract' }] }))).toBe(false);
    expect(ok(result({ byKind: [{ ...k, right: 0 }] }))).toBe(false);
    expect(ok(result({ byKind: [{ ...k, right: 81 }] }))).toBe(false);
    expect(ok(result({ byKind: [{ ...k, kind: 'estimation' as never }] }))).toBe(false);
    expect(ok(result({ missed: [{ ...miss(), text: 'x'.repeat(49) }] }))).toBe(false);
    expect(ok(result({ missed: [{ ...miss(), given: '1'.repeat(21) }] }))).toBe(false);
    expect(ok(result({ missed: [{ ...miss(), given: '' }] }))).toBe(false);
    expect(ok(result({ missed: Array.from({ length: 81 }, () => miss()) }))).toBe(false);
    // A full run's review stays small.
    const full = result({
      missed: Array.from({ length: 80 }, () => ({
        kind: 'percentages' as const,
        text: 'x'.repeat(48),
        answer: '1'.repeat(20),
        given: '2'.repeat(20),
      })),
    });
    expect(JSON.stringify(full).length).toBeLessThan(12_000);
  });

  it('accepts what a run produces and refuses what none could', () => {
    expect(problems(result())).toEqual([]);
    const k = { kind: 'divide', right: 40, wrong: 30, skipped: 10, ms: 400_000 } as const;
    const done = result({ byKind: [k], missed: [], endedBy: 'done', playedMs: 400_000 });
    expect(problems(done)).toEqual([]);
    // 80 reached is too many for a run of 60, and a run that is done reached them all.
    expect(problems(done, 'choice-60')).toContain('80 questions reached, the mode has 60');
    expect(problems({ ...done, byKind: [{ ...k, skipped: 9 }] })).toEqual([
      'the run ended on its last question before reaching it',
    ]);
    expect(problems({ ...done, endedBy: 'stop' })).toEqual([
      'every question was reached but the run did not end on the last',
    ]);
    // The clock.
    expect(problems(result({ endedBy: 'time', playedMs: 480_000 }))).toEqual([]);
    expect(problems(result({ endedBy: 'time' }))).toEqual(['the clock ran out before its time']);
    expect(problems(result({ playedMs: 400_000 }), 'typed-50')).toContain(
      'the run is longer than its clock',
    );
    expect(problems(result(), 'choice-80', 60_000)).toContain(
      'more time played than the run lasted',
    );
    // The missed list follows the counts.
    expect(problems(result({ missed: [] }))).toEqual([]);
    expect(problems(result({ missed: Array.from({ length: 5 }, () => miss()) }))).toEqual([
      'more questions listed as missed than were wrong or skipped',
    ]);
    expect(problems(result({ missed: [miss(null), miss(null)] }))).toEqual([
      'the missed questions do not match the counts',
    ]);
    // Three answers a second at most; skips are not counted.
    const fast = result({
      byKind: [{ kind: 'add-subtract', right: 40, wrong: 0, skipped: 30, ms: 1000 }],
      missed: [],
      playedMs: 5_000,
    });
    expect(problems(fast, 'choice-80', 8_000)).toEqual([
      'more answers than anyone gives in the time',
    ]);
    expect(problems({ ...fast, playedMs: 9_000 }, 'choice-80', 12_000)).toEqual([]);
  });

  it('goes through the record request', () => {
    const body = {
      game: 'arithmetic-sprint',
      mode: 'typed-50',
      result: result(),
      elapsedMs: 130_000,
    };
    expect(RecordMinigameRunRequest.safeParse(body).success).toBe(true);
    expect(RecordMinigameRunRequest.safeParse({ ...body, elapsedMs: 400_000 }).success).toBe(false);
    expect(RecordMinigameRunRequest.safeParse({ ...body, mode: 'standard' }).success).toBe(false);
  });
});
