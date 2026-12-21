import {
  SHAPE_CODE_COUNT,
  SHAPE_CODE_IDENTITY,
  SHAPE_CODE_MODES,
  shapeCode,
  shapeCodeChainLength,
  shapeCodeIsCode,
  shapeCodeMark,
  shapeCodeRun,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  deckOf,
  initRun,
  nearMissOf,
  type RunAction,
  type RunState,
  resultOf,
  runningScore,
  runReducer,
} from './logic';

const tick = (now: number): RunAction => ({ type: 'tick', now });
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));
const pick = (option: number, now: number): RunAction => ({ type: 'pick', option, now });

const right = (s: RunState) => s.deck[s.index]?.answer ?? 0;

describe('the items', () => {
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
    for (const n of answerAt) expect(n).toBeGreaterThan(options * 0.2);
    expect(hiddenAt[2]).toBeGreaterThan(0);
    expect(inverses).toBeGreaterThan(options * 0.6);
    expect(swaps).toBeGreaterThan(options * 0.9);
  });
});

describe('the run', () => {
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
});
