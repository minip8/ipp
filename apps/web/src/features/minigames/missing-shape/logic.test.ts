import {
  MISSING_SHAPE_MODES,
  type MissingShapeResult,
  missingShape,
  missingShapeIsValid,
  missingShapeOptions,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  explain,
  gridAt,
  initRun,
  levelAt,
  type RunAction,
  type RunState,
  resultOf,
  reviewRun,
  runReducer,
  scoreOf,
} from './logic';

const MODES = Object.keys(MISSING_SHAPE_MODES) as (keyof typeof MISSING_SHAPE_MODES)[];
const tick = (now: number): RunAction => ({ type: 'tick', now });
const pick = (shape: number, now: number): RunAction => ({ type: 'pick', shape, now });
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

describe('the grids', () => {
  it('forces the marked cell at the planned difficulty, in every mode over many seeds', () => {
    const problems: string[] = [];
    const fail = (what: string) => problems.length < 10 && problems.push(what);
    const answers = new Map<string, number[]>();
    const givens: Record<number, number[]> = { 4: [], 5: [] };
    for (const mode of MODES) {
      const side = MISSING_SHAPE_MODES[mode].side;
      const counts = new Array<number>(side).fill(0);
      for (let seed = 0; seed < 60; seed++)
        for (const index of [0, 3, 4, 9, 12, 20, 39]) {
          const g = gridAt(seed, mode, index);
          const at = `${mode} ${seed} #${index}`;
          if (g.cells[g.target] !== -1) fail(`${at}: the marked cell is given`);
          if (!missingShapeIsValid(g.givens, side)) fail(`${at}: not a valid grid`);
          const options = missingShapeOptions(g.givens, side, g.target);
          if (options.length !== 1 || options[0] !== g.answer)
            fail(`${at}: the marked cell may hold ${options.join(',')}`);
          const e = explain(g.cells, side, g.target);
          if (!e || e.answer !== g.answer) fail(`${at}: the deduction misses`);
          if (e?.steps.length !== levelAt(index) || g.level !== levelAt(index))
            fail(`${at}: difficulty ${e?.steps.length}, not ${levelAt(index)}`);
          const open = e?.target.ruledOut.filter((r) => !r.given).length ?? 0;
          if ((levelAt(index) === 0) !== (open === 0)) fail(`${at}: ${open} left by the givens`);
          counts[g.answer] = (counts[g.answer] ?? 0) + 1;
          givens[side]?.push(g.cells.filter((v) => v >= 0).length);
        }
      answers.set(mode, counts);
    }
    expect(problems).toEqual([]);
    for (const [mode, counts] of answers) {
      const total = counts.reduce((a, b) => a + b, 0);
      for (const c of counts) expect(c, mode).toBeGreaterThan(total / counts.length / 2);
    }
    const meanOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(meanOf(givens[4] ?? [])).toBeGreaterThan(5.5);
    expect(meanOf(givens[5] ?? [])).toBeGreaterThan(8);
  });
});

function answer(s: RunState, how: 'right' | 'wrong' | 'skip', now: number): RunState {
  const g = s.grid;
  if (!g) throw new Error('no grid');
  if (how === 'skip') return runReducer(s, { type: 'skip', now });
  return runReducer(s, pick(how === 'right' ? g.answer : (g.answer + 1) % g.side, now));
}

describe('the run', () => {
  it('plays whole runs to the clock in every mode, the result accepted and scored alike', () => {
    const problems: string[] = [];
    const fail = (what: string) => problems.length < 10 && problems.push(what);
    for (const mode of MODES)
      for (let seed = 0; seed < 12; seed++) {
        const at = `${mode} ${seed}`;
        let s = started(mode, seed);
        let now = COUNTDOWN_MS;
        let i = 0;
        while (s.phase !== 'over') {
          if (s.phase === 'item') {
            now += 3000 + ((seed * 7 + i) % 5) * 1000;
            s = answer(s, i % 6 === 5 ? 'wrong' : i % 9 === 8 ? 'skip' : 'right', now);
            i++;
          } else {
            now += 100;
            s = runReducer(s, tick(now));
          }
        }
        const result = resultOf(s) as MissingShapeResult;
        if (!missingShape.result.safeParse(result).success) fail(`${at}: refused by the schema`);
        const checked = missingShape.check?.(result, mode, now) ?? [];
        if (checked.length) fail(`${at}: ${checked.join('; ')}`);
        if (result.ended !== 'time') fail(`${at}: ended by ${result.ended}`);
        if (missingShape.score(result, mode) !== scoreOf(s)) fail(`${at}: score`);
        const keys = new Set(result.items.map((it) => `${it.givens}:${it.cell}`));
        if (keys.size !== result.items.length) fail(`${at}: a grid twice`);
        const review = reviewRun(result, mode);
        if (review.score !== scoreOf(s)) fail(`${at}: review score`);
        if (review.items.some((r) => r.level !== levelAt(r.index))) fail(`${at}: review levels`);
      }
    expect(problems).toEqual([]);
  });
});
