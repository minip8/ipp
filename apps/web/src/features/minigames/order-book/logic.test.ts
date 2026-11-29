import {
  type OrderBookInstrument,
  orderBook,
  orderBookFindArbitrage,
  orderBookIsArbitrage,
  orderBookRules,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  adviceOf,
  answerWords,
  FEEDBACK_MS,
  initRun,
  instrumentName,
  MULTIPLES_FROM,
  noteText,
  PENALTY_MS,
  profitablePositions,
  puzzleAt,
  type RunAction,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  SMALL_UNTIL,
  scoreOf,
} from './logic';

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const SEEDS = 300;

/** The taps that build a position from flat. */
function tapsFor(position: readonly number[]): RunAction[] {
  return position.flatMap((q, index) =>
    Array.from({ length: Math.abs(q) }, (): RunAction => ({ type: q > 0 ? 'buy' : 'sell', index })),
  );
}

/** A run through its countdown: the first puzzle is up at `COUNTDOWN_MS`. */
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

/** Answer the puzzle up right (by the search), then wait out the mark. */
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
  it('are a function of the seed, the index and the mode', () => {
    expect(puzzleAt(5, 3, 'standard')).toEqual(puzzleAt(5, 3, 'standard'));
    expect(puzzleAt(5, 3, 'standard')).not.toEqual(puzzleAt(6, 3, 'standard'));
    expect(puzzleAt(5, 3, 'standard')).not.toEqual(puzzleAt(5, 2, 'standard'));
    const a = started('sprint', 9);
    const b = started('sprint', 9);
    expect(a).toEqual(b);
  });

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
          // Every profitable position trades one bundle, always the same way: one arbitrage.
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
          // Three products and one or two bundles; multiples only from the eighth on.
          for (const v of seen) expect([40, 50, 41, 51]).toContain(v);
          if (i < MULTIPLES_FROM) expect([...seen].every((v) => v % 10 === 0)).toBe(true);
          else expect(seen.has(41) || seen.has(51)).toBe(true);
          expect(seen.has(40) || seen.has(41)).toBe(true);
          expect(seen.has(50) || seen.has(51)).toBe(true);
        }
      }
    });
  }

  it('says the answer in words', () => {
    const A = { counts: [1, 0, 0], bid: 40, ask: 42 } as OrderBookInstrument;
    const B = { counts: [0, 1, 0], bid: 34, ask: 36 } as OrderBookInstrument;
    const AB = (bid: number, ask: number) =>
      ({ counts: [1, 1, 0], bid, ask }) as OrderBookInstrument;
    expect(answerWords([A, B, AB(69, 71)])).toBe('Buy A + B at 71, sell A at 40 and B at 34: +3');
    expect(answerWords([A, B, AB(81, 83)])).toBe('Buy A at 42 and B at 36, sell A + B at 81: +3');
    expect(answerWords([A, B, AB(70, 75)])).toBe(
      'No arbitrage: A + B costs 75 to buy and its parts sell for 74; it sells for 70 and its parts cost 78',
    );
    const AAB = { counts: [2, 1, 0], bid: 108, ask: 112 } as OrderBookInstrument;
    expect(answerWords([A, B, AAB])).toBe('Buy 2A + B at 112, sell 2 A at 40 and B at 34: +2');
    expect(instrumentName({ counts: [1, 1, 2] })).toBe('A + B + 2C');
    expect(noteText({ kind: 'open', net: [0, 1, -2] })).toBe(
      'You are still long 1 B and short 2 C',
    );
    expect(noteText({ kind: 'loss', cash: -2 })).toBe('Flat, but that loses 2');
    expect(noteText({ kind: 'loss', cash: 0 })).toBe('Flat, but that makes nothing');
  });
});

describe('the run', () => {
  it('counts down, then shows the first puzzle at the end of the countdown', () => {
    let s = initRun('standard', 3, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1600))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 70));
    expect([s.phase, s.shownAt, s.puzzle]).toEqual([
      'puzzle',
      COUNTDOWN_MS,
      puzzleAt(3, 0, 'standard'),
    ]);
    expect(s.remainingMs).toBe(orderBookRules('standard').clockMs);
    // Ticks inside the same second change nothing.
    expect(runReducer(s, tick(COUNTDOWN_MS + 400))).toBe(s);
    expect(runReducer(s, tick(COUNTDOWN_MS + 1001)).remainingMs).toBe(
      orderBookRules('standard').clockMs - 1001,
    );
  });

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

  /** A seed whose first puzzle has an arbitrage, and one whose first has none. */
  const seedWhere = (arbitrage: boolean) => {
    for (let seed = 1; ; seed++)
      if (puzzleAt(seed, 0, 'sprint').arbitrage === arbitrage) return seed;
  };

  it('penalizes a submit that is not flat and one that loses, and the puzzle stays', () => {
    const seed = seedWhere(true);
    let s = started('sprint', seed);
    const p = s.puzzle;
    const found = p && orderBookFindArbitrage(p.instruments);
    if (!found || !p) throw new Error('no arbitrage');
    const t0 = COUNTDOWN_MS;
    // Nothing traded: Enter does nothing.
    expect(runReducer(s, { type: 'submit', now: t0 })).toBe(s);
    // Only the bundle leg: not flat.
    const bundle = found.position.length - 1;
    s = play(s, ...tapsFor(found.position.map((q, i) => (i === bundle ? q : 0))), {
      type: 'submit',
      now: t0 + 1000,
    });
    expect(s.phase).toBe('puzzle');
    expect(s.note?.kind).toBe('open');
    expect(noteText(s.note as never)).toMatch(/^You are still (long|short) 1 [AB]/);
    expect(s.penaltyMs).toBe(PENALTY_MS);
    expect(s.remainingMs).toBe(orderBookRules('sprint').clockMs - 1000 - PENALTY_MS);
    // The reverse of the arbitrage: flat and losing.
    s = play(s, { type: 'clear' }, ...tapsFor(found.position.map((q) => -q)), {
      type: 'submit',
      now: t0 + 2000,
    });
    expect(s.note?.kind).toBe('loss');
    expect(s.penaltyMs).toBe(2 * PENALTY_MS);
    expect(s.puzzle).toBe(p);
    // A change to the position clears the note; then the right answer.
    s = play(s, { type: 'clear' });
    expect(s.note).toBeNull();
    s = play(s, ...tapsFor(found.position), { type: 'submit', now: t0 + 3000 });
    expect([s.phase, s.last]).toEqual(['feedback', { ending: 'solved', cash: found.cash }]);
    s = play(s, { type: 'stop', now: t0 + 3100 });
    const result = valid(s, 'sprint');
    expect(result?.puzzles).toEqual([
      expect.objectContaining({
        ending: 'solved',
        wrongOpen: 1,
        wrongLoss: 1,
        wrongNone: 0,
        ms: 3000,
        position: found.position,
      }),
    ]);
    const v = reviewOf(result as never);
    expect([v.correct, v.wrong, v.penaltyMs, v.toLookAt.length]).toEqual([1, 2, 2 * PENALTY_MS, 1]);
    expect(adviceOf(v).join(' ')).toMatch(/not flat.*wrong way.*10 seconds/s);
  });

  it('takes a right "No arbitrage", and penalizes a wrong one', () => {
    let s = started('sprint', seedWhere(false));
    s = runReducer(s, { type: 'none', now: COUNTDOWN_MS + 500 });
    expect([s.phase, s.last?.ending, scoreOf(s)]).toEqual(['feedback', 'none', 1]);

    s = started('sprint', seedWhere(true));
    s = runReducer(s, { type: 'none', now: COUNTDOWN_MS + 500 });
    expect([s.phase, s.note, s.penaltyMs, s.wrong.none]).toEqual([
      'puzzle',
      { kind: 'none' },
      PENALTY_MS,
      1,
    ]);
    s = runReducer(s, { type: 'skip', now: COUNTDOWN_MS + 900 });
    expect([s.phase, s.last?.ending]).toEqual(['feedback', 'skipped']);
    s = runReducer(s, tick(COUNTDOWN_MS + 900 + FEEDBACK_MS));
    expect([s.phase, s.index, s.shownAt]).toEqual(['puzzle', 1, COUNTDOWN_MS + 900 + FEEDBACK_MS]);
    s = runReducer(s, { type: 'stop', now: COUNTDOWN_MS + 5000 });
    const result = valid(s, 'sprint');
    expect(result?.puzzles.map((p) => p.ending)).toEqual(['skipped', 'unfinished']);
    expect(result?.puzzles[0]?.wrongNone).toBe(1);
    expect(scoreOf(s)).toBe(0);
    const v = reviewOf(result as never);
    expect(v.toLookAt.map((x) => x.index)).toEqual([0, 1]);
    expect(adviceOf(v).join(' ')).toMatch(/one direction/);
  });

  it('caps each card at 3 a side, one side at a time, and takes units back', () => {
    let s = started('standard', 11);
    const buy: RunAction = { type: 'buy', index: 0 };
    s = play(s, buy, buy, buy);
    expect(s.position[0]).toBe(3);
    expect(runReducer(s, buy)).toBe(s);
    expect(runReducer(s, { type: 'sell', index: 0 })).toBe(s);
    s = play(s, { type: 'back', index: 0 }, { type: 'back', index: 0 }, { type: 'back', index: 0 });
    expect(s.position[0]).toBe(0);
    expect(runReducer(s, { type: 'back', index: 0 })).toBe(s);
    s = play(
      s,
      { type: 'sell', index: 1 },
      { type: 'sell', index: 1 },
      { type: 'sell', index: 1 },
      { type: 'sell', index: 1 },
    );
    expect(s.position[1]).toBe(-3);
    expect(s.selected).toBe(1);
    expect(runReducer(s, { type: 'buy', index: 1 })).toBe(s);
    s = runReducer(s, { type: 'back', index: 1 });
    expect(s.position[1]).toBe(-2);
    expect(runReducer(s, { type: 'buy', index: 9 })).toBe(s);
    s = play(s, { type: 'move', by: -1 }, { type: 'move', by: -1 });
    expect(s.selected).toBe(s.position.length - 1);
    s = runReducer(s, { type: 'select', index: 0 });
    expect(s.selected).toBe(0);
  });

  it('ends when the clock runs out mid-puzzle, penalties included', () => {
    const mode = 'sprint';
    let s = started(mode, seedWhere(true));
    let now = COUNTDOWN_MS;
    [s, now] = answer(s, now + 1000);
    // A wrong call takes 5 seconds off: the clock ends 5 seconds early.
    if (s.puzzle?.arbitrage) s = runReducer(s, { type: 'none', now: now + 100 });
    else s = play(s, { type: 'sell', index: 0 }, { type: 'submit', now: now + 100 });
    const deadline = COUNTDOWN_MS + orderBookRules(mode).clockMs - PENALTY_MS;
    expect(runReducer(s, tick(deadline - 1)).phase).toBe('puzzle');
    s = runReducer(s, tick(deadline + 300));
    expect(s.phase).toBe('over');
    const result = valid(s, mode);
    expect(result?.puzzles.map((p) => p.ending)).toEqual([
      expect.stringMatching(/solved|none/),
      'unfinished',
    ]);
    expect(result?.puzzles[1]?.ms).toBe(deadline - now);
    expect(scoreOf(s)).toBe(1);
  });

  it('ends at once when a penalty takes the last seconds', () => {
    let s = started('sprint', seedWhere(true));
    const late = COUNTDOWN_MS + orderBookRules('sprint').clockMs - 3000;
    s = runReducer(s, tick(late));
    s = runReducer(s, { type: 'none', now: late });
    expect(s.phase).toBe('over');
    valid(s, 'sprint');
  });

  it('reports nothing when stopped before anything happened', () => {
    let s = runReducer(initRun('standard', 2, 0), { type: 'stop', now: 10 });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);
    s = play(
      started('standard', 2),
      { type: 'buy', index: 0 },
      { type: 'stop', now: COUNTDOWN_MS + 5000 },
    );
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
  });

  it('gives a solved puzzle a position the contract counts, and nothing for a forged one', () => {
    let s = started('standard', 5);
    let now = COUNTDOWN_MS;
    [s, now] = answer(s, now + 3000);
    s = runReducer(s, { type: 'stop', now: now + 10 });
    const result = valid(s, 'standard');
    const first = result?.puzzles[0];
    if (!first) throw new Error('no puzzle');
    if (first.ending === 'solved')
      expect(orderBookIsArbitrage(first.instruments, first.position ?? [])).toBe(true);
    const forged = {
      puzzles: [{ ...first, ending: 'solved' as const, position: first.instruments.map(() => 0) }],
    };
    expect(orderBook.check?.(forged, 'standard', 0)).not.toEqual([]);
    expect(orderBook.score(forged, 'standard')).toBe(0);
  });
});
