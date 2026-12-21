import {
  CODE_COMPARE_ALPHABET,
  CODE_COMPARE_GAP_MS,
  CODE_COMPARE_ROUNDS,
  type CodeCompareMutation,
  codeCompare,
  codeCompareIsLookalike,
  codeCompareLength,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  roundAt,
  runReducer,
  scoreOf,
} from './logic';

const tick = (now: number): RunAction => ({ type: 'tick', now });
const pick = (choice: number, now: number): RunAction => ({ type: 'pick', choice, now });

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
    expect([...kinds.keys()].sort()).toEqual(['adjacent-swap', 'gap-swap', 'lookalike', 'replace']);
    for (const n of answers) expect(n).toBeGreaterThan(SEEDS * 30 * 0.2);
  });
});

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
});
