import {
  SHAPE_CODE_CLOCK_MS,
  SHAPE_CODE_COUNT,
  SHAPE_CODE_IDENTITY,
  SHAPE_CODE_MODES,
  type ShapeCodeResult,
  shapeCode,
  shapeCodeChainLength,
  shapeCodeIsCode,
  shapeCodeMark,
  shapeCodeRun,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  ALL_CODES,
  codeBetween,
  deckOf,
  describeRow,
  initRun,
  inverseCode,
  nearMissOf,
  type RunAction,
  type RunState,
  readOff,
  resultOf,
  routeOf,
  runningScore,
  runReducer,
  solveHidden,
  stepsOf,
  summarize,
  swapDigits,
  undoCode,
} from './logic';

const play = (s: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, s);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));
const pick = (option: number, now: number): RunAction => ({ type: 'pick', option, now });

/** The right option of the item on screen. */
const right = (s: RunState) => s.deck[s.index]?.answer ?? 0;

function valid(result: ShapeCodeResult | null, mode: string) {
  expect(result).not.toBeNull();
  expect(shapeCode.result.safeParse(result).success).toBe(true);
  expect(shapeCode.check?.(result as ShapeCodeResult, mode, 0)).toEqual([]);
}

describe('codes', () => {
  it('lists the 23 codes that change something', () => {
    expect(ALL_CODES).toHaveLength(23);
    expect(new Set(ALL_CODES).size).toBe(23);
    expect(ALL_CODES).not.toContain(SHAPE_CODE_IDENTITY);
    expect(ALL_CODES.every(shapeCodeIsCode)).toBe(true);
  });

  it('inverts, undoes and reads a code off two rows, worked by hand', () => {
    // 3142 takes c a d b from a b c d; its inverse 2413 takes it back.
    expect(inverseCode('3142')).toBe('2413');
    expect(inverseCode('2143')).toBe('2143');
    expect(undoCode('3142', ['c', 'a', 'd', 'b'])).toEqual(['a', 'b', 'c', 'd']);
    expect(codeBetween([0, 1, 2, 3], [2, 0, 3, 1])).toBe('3142');
    expect(swapDigits('3142', 0, 3)).toBe('2143');
    const problems: string[] = [];
    for (const c of ALL_CODES) {
      const row = [5, 3, 0, 1];
      if (shapeCodeRun([c, inverseCode(c)], row).join() !== row.join()) problems.push(`${c}⁻¹`);
      if (undoCode(c, shapeCodeRun([c], row)).join() !== row.join()) problems.push(`undo ${c}`);
      if (codeBetween(row, shapeCodeRun([c], row)) !== c) problems.push(`read ${c}`);
    }
    expect(problems).toEqual([]);
  });

  it('solves the hidden code of a chain wherever it is', () => {
    const input = [0, 1, 2, 3];
    const problems: string[] = [];
    for (const a of ALL_CODES)
      for (const b of ALL_CODES.slice(0, 8))
        for (const h of [0, 1, 2]) {
          const codes = [b, a, '2341'].map((c, i) => (i === h ? a : c));
          const output = shapeCodeRun(codes, input);
          if (solveHidden(codes, h, input, output) !== a) problems.push(`${codes} at ${h}`);
        }
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('names a wrong candidate by what it is to the right one', () => {
    const it1 = { codes: ['3142'], hidden: 0, input: [0, 1, 2, 3], output: [2, 0, 3, 1] };
    expect(nearMissOf(it1, '2413')).toBe('inverse');
    expect(nearMissOf(it1, '1342')).toBe('swap');
    expect(nearMissOf(it1, '4321')).toBe('other');
    // 2341 then 3142: the code right for 3142 then 2341 instead.
    const codes = ['2341', '3142'];
    const it2 = {
      codes,
      hidden: 1,
      input: [0, 1, 2, 3],
      output: shapeCodeRun(codes, [0, 1, 2, 3]),
    };
    const reversed = solveHidden([...codes].reverse(), 0, it2.input, it2.output);
    if (
      reversed !== inverseCode('3142') &&
      [...reversed].filter((d, i) => d !== '3142'[i]).length !== 2
    )
      expect(nearMissOf(it2, reversed)).toBe('order');
  });
});

describe('the items', () => {
  it('are a function of the mode and the seed', () => {
    expect(deckOf('single', 7)).toEqual(deckOf('single', 7));
    expect(deckOf('chained', 7)).toEqual(deckOf('chained', 7));
    expect(deckOf('single', 7)).not.toEqual(deckOf('single', 8));
    expect(initRun('chained', 7, 0).deck).toEqual(deckOf('chained', 7));
  });

  it('are sound over many seeds: one right candidate, near misses, no code asked twice', () => {
    const problems: string[] = [];
    const fail = (what: string) => problems.length < 10 && problems.push(what);
    const answerAt = [0, 0, 0, 0];
    const hiddenAt = [0, 0, 0];
    let inverses = 0;
    let swaps = 0;
    let options = 0;
    for (const mode of SHAPE_CODE_MODES)
      for (let seed = 0; seed < 150; seed++) {
        const deck = deckOf(mode, seed);
        if (deck.length !== SHAPE_CODE_COUNT[mode]) fail(`${mode} ${seed}: ${deck.length} items`);
        const asked = new Set(deck.map((q) => q.codes[q.hidden]));
        if (asked.size !== deck.length) fail(`${mode} ${seed}: a code asked twice`);
        for (const [i, q] of deck.entries()) {
          const at = `${mode} ${seed} item ${i + 1}`;
          if (q.codes.length !== shapeCodeChainLength(mode, i)) fail(`${at}: chain`);
          if (new Set(q.input).size !== 4) fail(`${at}: input`);
          if (shapeCodeRun(q.codes, q.input).join() !== q.output.join()) fail(`${at}: output`);
          if (q.output.join() === q.input.join()) fail(`${at}: changes nothing`);
          if (q.codes.some((c) => c === SHAPE_CODE_IDENTITY)) fail(`${at}: identity`);
          if (new Set(q.options).size !== 4) fail(`${at}: options repeat`);
          if (q.options.some((o) => !shapeCodeIsCode(o) || o === SHAPE_CODE_IDENTITY))
            fail(`${at}: an option is not a code`);
          // Exactly one candidate is right, and it is the one the item says.
          const marks = q.options.map((_, k) => shapeCodeMark({ ...q, given: k }));
          if (marks.filter((m) => m === 'right').length !== 1 || marks[q.answer] !== 'right')
            fail(`${at}: not one right candidate`);
          answerAt[q.answer] = (answerAt[q.answer] ?? 0) + 1;
          hiddenAt[q.hidden] = (hiddenAt[q.hidden] ?? 0) + 1;
          const answer = q.codes[q.hidden] as string;
          const kinds = q.options.filter((o) => o !== answer).map((o) => nearMissOf(q, o));
          if (kinds.filter((k) => k === 'swap').length > 1) fail(`${at}: two swaps`);
          if (kinds.includes('inverse')) inverses++;
          if (kinds.includes('swap')) swaps++;
          options++;
        }
      }
    expect(problems).toEqual([]);
    // The right one is anywhere, and most items show its inverse and one swap of it.
    for (const n of answerAt) expect(n).toBeGreaterThan(options * 0.2);
    expect(hiddenAt[2]).toBeGreaterThan(0);
    expect(inverses).toBeGreaterThan(options * 0.6);
    expect(swaps).toBeGreaterThan(options * 0.9);
  });

  it('are made fast', () => {
    const t = performance.now();
    for (let seed = 0; seed < 100; seed++) deckOf('chained', seed);
    expect(performance.now() - t).toBeLessThan(500);
  });
});

describe('the run', () => {
  it('counts down, then starts the clock on item 1', () => {
    let s = initRun('single', 3, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, pick(0, 1600))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 50));
    expect([s.phase, s.index, s.secondsLeft]).toEqual(['test', 0, 120]);
    expect(runReducer(s, tick(COUNTDOWN_MS + 60))).toBe(s);
    expect(runReducer(s, tick(COUNTDOWN_MS + 1001)).secondsLeft).toBe(119);
    expect(runReducer(s, pick(7, COUNTDOWN_MS + 100))).toBe(s);
  });

  it('plays whole runs in every mode over many seeds, every result accepted', () => {
    const problems: string[] = [];
    const fail = (what: string) => problems.length < 10 && problems.push(what);
    for (const mode of SHAPE_CODE_MODES)
      for (let seed = 0; seed < 100; seed++) {
        let s = started(mode, seed);
        let t = COUNTDOWN_MS;
        let expected = 0;
        for (let i = 0; i < SHAPE_CODE_COUNT[mode]; i++) {
          t += 2000;
          const move = (i + seed) % 5;
          if (move === 4) s = runReducer(s, { type: 'skip', now: t });
          else {
            const k = move === 3 ? (right(s) + 1) % 4 : right(s);
            expected += move === 3 ? -1 : 1;
            s = runReducer(s, pick(k, t));
          }
          if (i < SHAPE_CODE_COUNT[mode] - 1 && runningScore(s) !== expected)
            fail(`${mode} ${seed}: running score`);
        }
        const result = resultOf(s);
        if (s.phase !== 'over' || s.ended !== 'finished' || !result) {
          fail(`${mode} ${seed}: not finished`);
          continue;
        }
        if (!shapeCode.result.safeParse(result).success) fail(`${mode} ${seed}: schema`);
        const checked = shapeCode.check?.(result, mode, 0) ?? [];
        if (checked.length) fail(`${mode} ${seed}: ${checked.join('; ')}`);
        if (shapeCode.score(result, mode) !== expected) fail(`${mode} ${seed}: score`);
        if (result.items.some((it) => it.ms !== 2000)) fail(`${mode} ${seed}: times`);
      }
    expect(problems).toEqual([]);
  });

  it('ends on the clock, keeping the item on screen as left', () => {
    let s = started('single', 5);
    s = play(s, pick(right(s), COUNTDOWN_MS + 3000));
    s = play(s, { type: 'skip', now: COUNTDOWN_MS + 4000 });
    expect(s.last).toEqual({ index: 1, mark: 'blank' });
    const end = COUNTDOWN_MS + SHAPE_CODE_CLOCK_MS.single;
    // A pick after the clock ran out is the end, not an answer.
    const late = runReducer(s, pick(right(s), end + 10));
    expect([late.phase, late.ended, late.index]).toEqual(['over', 'time', 2]);
    s = runReducer(s, tick(end + 40));
    expect([s.phase, s.ended]).toEqual(['over', 'time']);
    const result = resultOf(s) as ShapeCodeResult;
    valid(result, 'single');
    expect(result.items).toHaveLength(3);
    expect(result.items.map((it) => it.given)).toEqual([s.deck[0]?.answer, null, null]);
    expect(result.items.map((it) => it.ms)).toEqual([
      3000,
      1000,
      SHAPE_CODE_CLOCK_MS.single - 4000,
    ]);
    expect(shapeCode.score(result, 'single')).toBe(1);
    const review = summarize(result, 'single');
    expect([review.right, review.wrong, review.blank]).toEqual([1, 0, 2]);
    expect(review.advice.some((a) => /clock ran out with 18 items to go/.test(a))).toBe(true);
    expect(runReducer(s, tick(end + 5000))).toBe(s);
  });

  it('reports nothing when stopped before an answer, and the answers when stopped after', () => {
    expect(resultOf(runReducer(initRun('chained', 9, 0), { type: 'stop', now: 1 }))).toBeNull();
    let s = started('chained', 9);
    expect(resultOf(runReducer(s, { type: 'stop', now: 5000 }))).toBeNull();
    s = play(s, pick(right(s), 5000), pick((right(s) + 2) % 4, 6000));
    s = runReducer(s, { type: 'stop', now: 9000 });
    const result = resultOf(s) as ShapeCodeResult;
    valid(result, 'chained');
    expect(result.ended).toBe('stopped');
    expect(result.items).toHaveLength(2);
    expect(shapeCode.score(result, 'chained')).toBe(0);
  });
});

describe('the review', () => {
  it('works an item through step by step', () => {
    const it = {
      input: [0, 1, 2, 3],
      codes: ['2341', '3142'],
      hidden: 1,
      output: shapeCodeRun(['2341', '3142'], [0, 1, 2, 3]),
    };
    const steps = stepsOf(it);
    // 2341 takes square, triangle, diamond, circle; 3142 then takes the diamond first.
    expect(steps.map((s) => s.after)).toEqual([
      [1, 2, 3, 0],
      [3, 1, 0, 2],
    ]);
    expect(steps.map((s) => s.hidden)).toEqual([false, true]);
    expect(describeRow(steps[1]?.after ?? [])).toBe('diamond, square, circle, triangle');
    expect(readOff(steps[1] as never)).toBe(
      'the diamond in place 1 was in place 3, the square in place 2 was in place 1, the circle in place 3 was in place 4, the triangle in place 4 was in place 2: 3142.',
    );
    expect(routeOf(it)).toMatch(
      /^Apply the codes before it to the input; the row after it is the output/,
    );
    expect(routeOf({ codes: ['3142', '2341'], hidden: 0 })).toMatch(
      /^The row before it is the input; take the output back/,
    );
    expect(routeOf({ codes: ['3142'], hidden: 0 })).toBeNull();
  });

  it('counts the near misses picked and says what to work on', () => {
    const q = deckOf('single', 11);
    const items = q.slice(0, 6).map((x, i) => {
      const answer = x.codes[0] as string;
      const inverse = x.options.indexOf(inverseCode(answer));
      const wrong = inverse >= 0 && inverse !== x.answer ? inverse : (x.answer + 1) % 4;
      const given = i < 3 ? wrong : x.answer;
      return { ...x, given, ms: 4000 };
    });
    const result: ShapeCodeResult = {
      items: items.map(({ answer: _, ...it }) => it),
      ended: 'stopped',
    };
    valid(result, 'single');
    const s = summarize(result, 'single');
    expect([s.right, s.wrong, s.blank, s.score]).toEqual([3, 3, 0, 0]);
    expect(s.secondsEach).toBe(4);
    expect(s.missed.map((m) => m.index)).toEqual([0, 1, 2]);
    expect(s.misses.inverse + s.misses.swap + s.misses.order + s.misses.other).toBe(3);
    if (s.misses.inverse >= 2) expect(s.advice[0]).toMatch(/read backwards/);
    expect(s.advice.some((a) => /blind guess among four/.test(a))).toBe(true);
    expect(s.byPlace).toEqual([]);
    const chained = resultOf(
      play(
        started('chained', 3),
        ...Array.from({ length: 16 }, (_, i) => pick(0, COUNTDOWN_MS + (i + 1) * 1000)),
      ),
    ) as ShapeCodeResult;
    valid(chained, 'chained');
    const c = summarize(chained, 'chained');
    expect(c.byPlace.reduce((n, p) => n + p.total, 0)).toBe(16);
    expect(c.byPlace.map((p) => p.label)).toContain('Hidden code in the middle');
  });
});
