import {
  TASK_SWITCH_BLANK_MS,
  TASK_SWITCH_DURATION_MS,
  TASK_SWITCH_MAX_RUN,
  TASK_SWITCH_MAX_TRIALS,
  type TaskSwitchResult,
  taskSwitch,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  answerOf,
  currentTrial,
  distractorOf,
  initRun,
  type RunAction,
  type RunState,
  resultOf,
  runReducer,
  type Side,
  scoreOf,
  summarize,
  type Trial,
  trialsFor,
} from './logic';

const MODES = ['classic', 'dual'] as const;
const SEEDS = Array.from({ length: 250 }, (_, i) => i * 7919 + 13);
const tick = (now: number): RunAction => ({ type: 'tick', now });
const press = (side: Side, now: number): RunAction => ({ type: 'answer', side, now });

const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

function expectAccepted(s: RunState, mode: string, elapsedMs: number) {
  const r = resultOf(s) as TaskSwitchResult;
  expect(taskSwitch.result.safeParse(r).success).toBe(true);
  expect(taskSwitch.check?.(r, mode, elapsedMs)).toEqual([]);
  expect(taskSwitch.score(r, mode)).toBe(scoreOf(s));
  return r;
}

const decks = new Map<string, Trial[][]>();
const decksOf = (mode: string) => {
  let d = decks.get(mode);
  if (!d) {
    d = SEEDS.map((seed) => trialsFor(mode, seed));
    decks.set(mode, d);
  }
  return d;
};

function collector() {
  const problems: string[] = [];
  const fail = (what: string) => {
    if (problems.length < 10) problems.push(what);
  };
  const within = (what: string, x: number, lo: number, hi: number) => {
    if (!(x > lo && x < hi)) fail(`${what} ${x.toFixed(3)} outside (${lo}, ${hi})`);
  };
  return { problems, fail, within };
}

describe('the trials', () => {
  for (const mode of MODES)
    it(`${mode}: switch about 40% of the time, never repeat a task five times, balance the answers`, () => {
      const { problems, fail, within } = collector();
      decksOf(mode).forEach((deck, k) => {
        const seed = SEEDS[k];
        if (deck.length !== TASK_SWITCH_MAX_TRIALS + 1) fail(`seed ${seed}: ${deck.length} trials`);
        let run = 0;
        deck.forEach((t, i) => {
          const prev = deck[i - 1];
          if (t.sw !== (prev && prev.task !== t.task ? 1 : 0))
            fail(`seed ${seed} trial ${i}: switch flag ${t.sw}`);
          run = t.sw || !prev ? 1 : run + 1;
          if (run > TASK_SWITCH_MAX_RUN) fail(`seed ${seed} trial ${i}: run of ${run}`);
        });
        for (const part of [deck.slice(0, 100), deck]) {
          const at = `seed ${seed} first ${part.length}:`;
          let switches = 0;
          let right = 0;
          let pulls = 0;
          for (const t of part) {
            const answer = answerOf(t);
            if (t.sw) switches++;
            if (answer === 'right') right++;
            if (distractorOf(t) !== answer) pulls++;
          }
          within(`${at} switch rate`, switches / (part.length - 1), 0.34, 0.46);
          if (Math.abs(right - part.length / 2) > 4) fail(`${at} ${right} right answers`);
          within(`${at} distractor disagreeing`, pulls / part.length, 0.3, 0.7);
        }
        let task0 = 0;
        for (const t of deck) if (t.task === 0) task0++;
        within(`seed ${seed} task 0 share`, task0 / deck.length, 0.35, 0.65);
      });
      expect(problems).toEqual([]);
    });
});

describe('the run', () => {
  for (const mode of MODES)
    it(`${mode}: a perfect run at 400 ms a trial ends with the clock, the trial it cut unrecorded`, () => {
      let s = started(mode, 77);
      let now = COUNTDOWN_MS;
      while (s.phase !== 'over') {
        const t = currentTrial(s);
        if (t) {
          now += 400;
          s = runReducer(s, press(answerOf(t), now));
        } else {
          now += TASK_SWITCH_BLANK_MS;
          s = runReducer(s, tick(now));
        }
      }
      const r = expectAccepted(s, mode, COUNTDOWN_MS + TASK_SWITCH_DURATION_MS);
      expect(r.trials).toHaveLength(138);
      expect(r.trials.every((t) => t.out === 'r' && t.ms === 400)).toBe(true);
      expect(scoreOf(s)).toBe(138);
      expect(r.trials.map((t) => t.task)).toEqual(s.deck.slice(0, 138).map((t) => t.task));
      const sum = summarize(r);
      expect(sum.switchCost).toBe(0);
      expect(sum.all.accuracy).toBe(1);
    });
});
