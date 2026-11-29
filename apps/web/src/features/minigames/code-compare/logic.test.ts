import {
  CODE_COMPARE_ALPHABET,
  CODE_COMPARE_GAP_MS,
  CODE_COMPARE_ROUNDS,
  type CodeCompareMutation,
  codeCompare,
  codeCompareIsLookalike,
  codeCompareLength,
  codeCompareWindowMs,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  BAR_STEP_MS,
  grouped,
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  roundAt,
  runReducer,
  scoreOf,
  summarize,
  windowLeft,
} from './logic';

const tick = (now: number): RunAction => ({ type: 'tick', now });
const pick = (choice: number, now: number): RunAction => ({ type: 'pick', choice, now });

/** The kind of a single mutation that turns `ref` into `cand`, by each kind's own definition. */
function mutationOf(ref: string, cand: string): CodeCompareMutation | null {
  if (ref.length !== cand.length) return null;
  const diff = [...ref].flatMap((c, i) => (c !== cand[i] ? [i] : []));
  if (diff.length === 1) {
    const i = diff[0] as number;
    return codeCompareIsLookalike(ref[i] as string, cand[i] as string) ? 'lookalike' : 'replace';
  }
  if (diff.length === 2) {
    const [i, j] = diff as [number, number];
    if (ref[i] !== cand[j] || ref[j] !== cand[i]) return null;
    if (j - i === 1) return 'adjacent-swap';
    if (j - i === 2 || j - i === 3) return 'gap-swap';
  }
  return null;
}

const CODE = new RegExp(`^[${CODE_COMPARE_ALPHABET}]+$`);

describe('rounds', () => {
  it('have four distinct candidates, one the reference, three a single mutation of their kind', () => {
    const kinds = new Map<string, number>();
    const answers = [0, 0, 0, 0];
    const problems: string[] = [];
    const fail = (what: string) => {
      if (problems.length < 10) problems.push(what);
    };
    const twins = new Set(
      [...CODE_COMPARE_ALPHABET].filter((c) =>
        [...CODE_COMPARE_ALPHABET].some((d) => codeCompareIsLookalike(c, d)),
      ),
    );
    const SEEDS = 320;
    for (let seed = 0; seed < SEEDS; seed++)
      for (let i = 0; i < CODE_COMPARE_ROUNDS; i++) {
        const r = roundAt(seed * 7919 + 13, i);
        const at = `seed ${seed} round ${i}`;
        if (r.reference.length !== codeCompareLength(i) || !CODE.test(r.reference))
          fail(`${at}: reference ${r.reference}`);
        if ([...r.reference].filter((c) => twins.has(c)).length < 2)
          fail(`${at}: ${r.reference} has fewer than two lookalike characters`);
        if (r.candidates.length !== 4 || new Set(r.candidates).size !== 4)
          fail(`${at}: candidates ${r.candidates.join(' ')}`);
        if (r.candidates.filter((c) => c === r.reference).length !== 1)
          fail(`${at}: not exactly one match`);
        if (r.candidates[r.answer] !== r.reference) fail(`${at}: answer is not the reference`);
        for (const [k, c] of r.candidates.entries()) {
          if (k === r.answer) {
            if (r.kinds[k] !== null) fail(`${at}: the match has a kind`);
            continue;
          }
          const kind = mutationOf(r.reference, c);
          if (!CODE.test(c) || kind === null || kind !== r.kinds[k])
            fail(`${at}: ${r.reference} → ${c} is ${kind}, said ${r.kinds[k]}`);
          kinds.set(String(kind), (kinds.get(String(kind)) ?? 0) + 1);
        }
        answers[r.answer] = (answers[r.answer] ?? 0) + 1;
      }
    expect(problems).toEqual([]);
    // Every kind turns up, and the right answer is anywhere.
    expect([...kinds.keys()].sort()).toEqual(['adjacent-swap', 'gap-swap', 'lookalike', 'replace']);
    for (const n of answers) expect(n).toBeGreaterThan(SEEDS * 30 * 0.2);
  });

  it('are a function of the seed and the index', () => {
    expect(roundAt(42, 3)).toEqual(roundAt(42, 3));
    expect(roundAt(42, 3).reference).not.toBe(roundAt(43, 3).reference);
    expect(roundAt(42, 3).reference).not.toBe(roundAt(42, 4).reference);
  });

  it('are grouped for reading the same way at each length', () => {
    expect(grouped('ABCDEFG')).toEqual(['ABCD', 'EFG']);
    expect(grouped('ABCDEFGH')).toEqual(['ABCD', 'EFGH']);
    expect(grouped('ABCDEFGHI')).toEqual(['ABC', 'DEF', 'GHI']);
    expect(grouped('ABCDEFGHIJ')).toEqual(['ABCD', 'EFG', 'HIJ']);
  });
});

/** Start a run and play each round with `play(round index, state, now)` until it is over. */
function runThrough(
  mode: string,
  seed: number,
  play: (i: number, s: RunState, now: number) => { s: RunState; now: number },
) {
  let now = 500;
  let s = initRun(mode, seed, now);
  now += COUNTDOWN_MS;
  s = runReducer(s, tick(now));
  const scores: number[] = [];
  for (let i = 0; s.phase !== 'over'; i++) {
    expect(s.phase).toBe('round');
    expect(s.index).toBe(i);
    expect(s.phaseAt).toBe(now);
    ({ s, now } = play(i, s, now));
    scores.push(scoreOf(s));
    if (s.phase === 'over') break;
    expect(s.phase).toBe('blank');
    // Picks during the blank are ignored.
    expect(runReducer(s, pick(0, now + 10))).toBe(s);
    s = runReducer(s, tick(now + CODE_COMPARE_GAP_MS - 1));
    expect(s.phase).toBe('blank');
    now += CODE_COMPARE_GAP_MS;
    s = runReducer(s, tick(now + 7));
  }
  return { s, now, scores };
}

const accepted = (s: RunState, mode: string, elapsedMs: number) => {
  const result = resultOf(s);
  expect(codeCompare.result.safeParse(result).success).toBe(true);
  expect(codeCompare.check?.(result as never, mode, elapsedMs)).toEqual([]);
  return result as NonNullable<typeof result>;
};

describe('the run', () => {
  it('counts down, then opens the first round with the window full', () => {
    let s = initRun('standard', 5, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1600))).toBe(s);
    expect(runReducer(s, pick(0, 1700))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 40));
    expect([s.phase, s.phaseAt, s.index]).toEqual(['round', COUNTDOWN_MS, 0]);
    expect(s.round).toEqual(roundAt(5, 0));
    expect(windowLeft(s)).toBe(1);
    s = runReducer(s, tick(COUNTDOWN_MS + 3000));
    expect(windowLeft(s)).toBeCloseTo(0.5, 5);
    // A tick within the same step of the bar changes nothing.
    expect(runReducer(s, tick(COUNTDOWN_MS + 3000 + BAR_STEP_MS - 1))).toBe(s);
  });

  for (const mode of ['standard', 'pressure'])
    it(`${mode}: a perfect run scores 30, every round its own window`, () => {
      const { s, now, scores } = runThrough(mode, 11, (i, s, now) => {
        const at = now + 400 + i;
        return { s: runReducer(s, pick(s.round?.answer ?? 0, at)), now: at };
      });
      expect(s.phase).toBe('over');
      const result = accepted(s, mode, now);
      expect(result.rounds).toHaveLength(CODE_COMPARE_ROUNDS);
      expect(result.rounds.map((r) => r.ms)).toEqual(result.rounds.map((_, i) => 400 + i));
      expect(codeCompare.score(result, mode)).toBe(30);
      expect(scores.at(-1)).toBe(30);
    });

  it('marks wrong picks with their mutation and lets timeouts pass for nothing', () => {
    const mode = 'pressure';
    const seed = 77;
    const { s, now, scores } = runThrough(mode, seed, (i, s, now) => {
      const r = s.round;
      if (!r) throw new Error('no round');
      if (i % 3 === 1) {
        const window = codeCompareWindowMs(mode, i);
        const after = runReducer(s, tick(now + window - 1));
        expect(after.phase).toBe('round');
        const out = runReducer(after, tick(now + window + 80));
        // The timeout is at the window exactly, and the blank runs from there.
        expect(out.phaseAt).toBe(now + window);
        return { s: out, now: now + window };
      }
      if (i % 3 === 2)
        return { s: runReducer(s, pick((r.answer + 1) % 4, now + 900)), now: now + 900 };
      return { s: runReducer(s, pick(r.answer, now + 600)), now: now + 600 };
    });
    const result = accepted(s, mode, now);
    expect(result.rounds.map((r) => r.outcome)).toEqual(
      Array.from({ length: 30 }, (_, i) => ['right', 'timeout', 'wrong'][i % 3]),
    );
    result.rounds.forEach((r, i) => {
      if (r.outcome === 'wrong')
        expect(r.kind).toBe(roundAt(seed, i).kinds[(roundAt(seed, i).answer + 1) % 4]);
      else expect(r.kind).toBeUndefined();
      if (r.outcome === 'timeout') expect(r.ms).toBe(codeCompareWindowMs(mode, i));
    });
    expect(codeCompare.score(result, mode)).toBe(0);
    expect(scores.at(-1)).toBe(0);
    const sum = summarize(result);
    expect([sum.right, sum.wrong, sum.timeout, sum.meanMs]).toEqual([10, 10, 10, 750]);
    expect(sum.fooledBy.reduce((a, f) => a + f.count, 0)).toBe(10);
    expect(sum.firstHalf.played + sum.secondHalf.played).toBe(30);
    expect(sum.advice.join(' ')).toMatch(/blind guess among four loses half a point/);
  });

  it('a pick that comes after the window closed is a timeout', () => {
    let s = runReducer(initRun('standard', 3, 0), tick(COUNTDOWN_MS));
    s = runReducer(s, pick(s.round?.answer ?? 0, COUNTDOWN_MS + 6500));
    expect(s.rounds).toEqual([{ outcome: 'timeout', ms: 6000 }]);
    expect(s.phaseAt).toBe(COUNTDOWN_MS + 6000);
    expect(runReducer(s, pick(9, COUNTDOWN_MS + 6600))).toBe(s);
  });

  it('reports nothing when stopped before a round, and the rounds so far after one', () => {
    let s = initRun('standard', 5, 0);
    s = runReducer(s, { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);

    s = runReducer(initRun('standard', 5, 0), tick(COUNTDOWN_MS));
    s = runReducer(s, { type: 'stop' });
    expect(resultOf(s)).toBeNull();

    s = runReducer(initRun('standard', 5, 0), tick(COUNTDOWN_MS));
    const wrongChoice = ((s.round?.answer ?? 0) + 2) % 4;
    s = runReducer(s, pick(wrongChoice, COUNTDOWN_MS + 1234));
    s = runReducer(s, tick(COUNTDOWN_MS + 1234 + CODE_COMPARE_GAP_MS));
    expect(s.phase).toBe('round');
    s = runReducer(s, { type: 'stop' });
    const result = accepted(s, 'standard', COUNTDOWN_MS + 2000);
    expect(result.rounds).toEqual([
      { outcome: 'wrong', ms: 1234, kind: roundAt(5, 0).kinds[wrongChoice] },
    ]);
    expect(codeCompare.score(result, 'standard')).toBe(-1);
    expect(scoreOf(s)).toBe(-1);
  });
});

describe('the review', () => {
  it('tells lookalike trouble apart and compares the halves', () => {
    const rounds = [
      ...Array.from({ length: 15 }, () => ({ outcome: 'right' as const, ms: 2000 })),
      ...Array.from({ length: 15 }, (_, i) =>
        i < 6
          ? { outcome: 'wrong' as const, ms: 1500, kind: 'lookalike' as const }
          : { outcome: 'right' as const, ms: 1000 },
      ),
    ];
    const s = summarize({ rounds });
    expect(s.firstHalf).toEqual({ played: 15, right: 15, accuracy: 1 });
    expect(s.secondHalf).toEqual({ played: 15, right: 9, accuracy: 0.6 });
    expect(s.fooledBy.find((f) => f.kind === 'lookalike')?.count).toBe(6);
    const advice = s.advice.join(' ');
    expect(advice).toMatch(/Lookalikes caught you most/);
    expect(advice).toMatch(/Accuracy fell/);
    expect(advice).not.toMatch(/blind guess/);
    expect(advice).toMatch(/chunks of three or four/);
  });
});
