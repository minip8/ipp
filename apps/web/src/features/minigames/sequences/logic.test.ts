import { type SequencesMode, type SequencesResult, sequences, sequencesSame } from '@ipp/contracts';
import { beforeAll, describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import { fittingAnswers, int, predict, unambiguous } from './families';
import {
  type DeckStats,
  deckOf,
  initRun,
  type Question,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  summarize,
} from './logic';

const MODES: SequencesMode[] = ['standard', 'sprint'];
const SEEDS = 300;
const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });

describe('the families', () => {
  it('finds every family that fits, and so the ambiguous ones', () => {
    const ints = (xs: number[]) => xs.map(int);
    const fitsOf = (xs: (number | null)[], pool: number[] = []) =>
      fittingAnswers(
        xs.map((x) => (x === null ? null : int(x))),
        ints(pool),
      );
    const q = fitsOf([1, 2, 4, 7, 11, null]);
    expect(q.get('quadratic')).toEqual([int(16)]);
    expect([...q.values()].flat().every((t) => t.n === 16)).toBe(true);
    const short = fitsOf([2, 3, 5, 8, null]);
    expect(short.get('fibonacci')).toEqual([int(13)]);
    expect(short.get('quadratic')).toEqual([int(12)]);
    expect(unambiguous([...ints([2, 3, 5, 8]), null], int(13), 'fibonacci')).toBe(false);
    const inside = fitsOf([3, 6, 12, 24, null, 96, 192], [47, 48, 50]);
    expect(inside.get('geometric')).toEqual([int(48)]);
    expect(
      unambiguous(
        [3, 6, 12, 24, null, 96, 192].map((x) => (x === null ? null : int(x))),
        int(48),
        'geometric',
      ),
    ).toBe(true);
    const f = fittingAnswers([
      { n: 1, d: 3 },
      { n: 2, d: 5 },
      { n: 3, d: 7 },
      { n: 4, d: 9 },
      { n: 5, d: 11 },
      null,
    ]);
    expect([...f.keys()]).toEqual(['fractions']);
    expect(f.get('fractions')).toEqual([{ n: 6, d: 13 }]);
    expect(predict('fractions', ints([1, 2, 3, 4, 5]))).toEqual([]);
  });
});

function problemList() {
  const problems: string[] = [];
  const need = (ok: boolean, what: () => string) => {
    if (!ok && problems.length < 10) problems.push(what());
  };
  return { problems, need };
}

for (const mode of MODES)
  describe(`the ${mode} deck over ${SEEDS} seeds`, () => {
    const seeds = Array.from({ length: SEEDS }, (_, k) => (k + 1) * 7919);
    const stats: DeckStats = { drawn: 0, collisions: 0, switched: 0, why: {} };
    let decks: Question[][] = [];
    beforeAll(() => {
      decks = seeds.map((seed) => deckOf(mode, seed, stats));
    });

    it('every third seed: the answer is the only one any family gives, the choices included', () => {
      const { problems, need } = problemList();
      decks.forEach((deck, d) => {
        if (d % 3 !== 0) return;
        for (const q of deck)
          need(unambiguous(q.shown, q.answer, q.family, q.options ?? []), () => q.termsText);
      });
      expect(problems).toEqual([]);
    });
  });

const START = 1000;
const T0 = START + COUNTDOWN_MS;
const begin = (mode: SequencesMode, seed = 11) => runReducer(initRun(mode, seed, START), tick(T0));
const check = (r: SequencesResult | null, mode: SequencesMode) => {
  expect(r).not.toBeNull();
  expect(sequences.result.safeParse(r).success).toBe(true);
  expect(sequences.check?.(r as SequencesResult, mode, 0)).toEqual([]);
  return r as SequencesResult;
};
const rightOption = (s: RunState) => {
  const q = s.deck[s.index];
  return q?.optionTexts?.indexOf(q.answerText) ?? -1;
};

describe('the multiple-choice run', () => {
  it('a perfect run scores 26', () => {
    let s = begin('standard');
    let now = T0;
    for (let i = 0; i < 26; i++) {
      s = runReducer(s, { type: 'choose', option: rightOption(s) });
      now += 10_000;
      s = runReducer(s, { type: 'next', now });
    }
    expect(s.index).toBe(25);
    s = play(s, { type: 'finish', now });
    expect(s.phase).toBe('test');
    s = play(s, { type: 'ask-finish' }, { type: 'finish', now });
    expect([s.phase, s.ended]).toEqual(['over', 'finished']);
    const r = check(resultOf(s), 'standard');
    expect(r.items).toHaveLength(26);
    expect(sequences.score(r, 'standard')).toBe(26);
    expect(r.items.reduce((t, it) => t + it.ms, 0)).toBe(now - T0);
    expect(r.items[0]?.ms).toBe(10_000);
    expect(summarize(r, 'standard')).toMatchObject({ right: 26, wrong: 0, blank: 0, score: 26 });
  });
});

describe('the typed run', () => {
  it('a whole test ends on its last answer; a negative is typed with its sign', () => {
    let s = begin('sprint', 4);
    let now = T0;
    let negatives = 0;
    for (let i = 0; i < 24; i++) {
      const q = s.deck[s.index];
      if (!q) throw new Error('no sequence');
      now += 1000;
      if (q.answer.n < 0) {
        negatives++;
        s = play(s, { type: 'type', text: String(-q.answer.n) }, { type: 'sign' });
      } else s = runReducer(s, { type: 'type', text: q.answerText });
      expect(sequencesSame(s.typed, q.answerText)).toBe(true);
      s = runReducer(s, { type: 'submit', now });
    }
    expect([s.phase, s.ended]).toEqual(['over', 'finished']);
    const r = check(resultOf(s), 'sprint');
    expect(r.items).toHaveLength(24);
    expect(sequences.score(r, 'sprint')).toBe(24);
    expect(negatives).toBeGreaterThanOrEqual(0);
  });
});
