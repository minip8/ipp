import {
  TASK_SWITCH_BLANK_MS,
  TASK_SWITCH_DURATION_MS,
  TASK_SWITCH_MAX_RUN,
  TASK_SWITCH_MAX_TRIALS,
  TASK_SWITCH_WINDOW_MS,
  type TaskSwitchResult,
  taskSwitch,
} from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from '../shell/logic';
import {
  ADDEND_MAX,
  ADDEND_MIN,
  ARROW_ROW,
  advice,
  answerOf,
  answerUnder,
  currentTrial,
  distractorOf,
  initRun,
  MARK_MS,
  nextEventAt,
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
const flip = (s: Side): Side => (s === 'left' ? 'right' : 'left');

/** A run whose countdown has just ended at `COUNTDOWN_MS`. */
const started = (mode: string, seed: number) =>
  runReducer(initRun(mode, seed, 0), tick(COUNTDOWN_MS));

/** Every result must be one the API takes, with the score the screen showed. */
function expectAccepted(s: RunState, mode: string, elapsedMs: number) {
  const r = resultOf(s) as TaskSwitchResult;
  expect(taskSwitch.result.safeParse(r).success).toBe(true);
  expect(taskSwitch.check?.(r, mode, elapsedMs)).toEqual([]);
  expect(taskSwitch.score(r, mode)).toBe(scoreOf(s));
  return r;
}

/** Each seed's trials, built once per mode for every property below. */
const decks = new Map<string, Trial[][]>();
const decksOf = (mode: string) => {
  let d = decks.get(mode);
  if (!d) {
    d = SEEDS.map((seed) => trialsFor(mode, seed));
    decks.set(mode, d);
  }
  return d;
};

/** Collects violations with plain comparisons; the test asserts once that there are none. */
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
  it('are a function of the mode and the seed', () => {
    expect(trialsFor('classic', 5)).toEqual(trialsFor('classic', 5));
    expect(trialsFor('dual', 5)).toEqual(trialsFor('dual', 5));
    expect(trialsFor('classic', 5)).not.toEqual(trialsFor('classic', 6));
    expect(trialsFor('classic', 5)).toHaveLength(TASK_SWITCH_MAX_TRIALS + 1);
  });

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
        // A realistic run (the first 100) and the whole deck.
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
          // The cued answer comes from bags of eight, half each: within four of half.
          if (Math.abs(right - part.length / 2) > 4) fail(`${at} ${right} right answers`);
          within(`${at} distractor disagreeing`, pulls / part.length, 0.3, 0.7);
        }
        let task0 = 0;
        for (const t of deck) if (t.task === 0) task0++;
        within(`seed ${seed} task 0 share`, task0 / deck.length, 0.35, 0.65);
      });
      expect(problems).toEqual([]);
    });

  it('classic: digits from 1 to 9 but 5, never the same twice running, about half even and half high', () => {
    const { problems, fail, within } = collector();
    const allowed = new Set([1, 2, 3, 4, 6, 7, 8, 9]);
    decksOf('classic').forEach((deck, k) => {
      const seed = SEEDS[k];
      let even = 0;
      let high = 0;
      let last = -1;
      deck.forEach((t, i) => {
        const d = t.stim.kind === 'digit' ? t.stim.digit : -1;
        if (!allowed.has(d)) fail(`seed ${seed} trial ${i}: digit ${d}`);
        if (d === last) fail(`seed ${seed} trial ${i}: ${d} twice running`);
        last = d;
        if (d % 2 === 0) even++;
        if (d > 5) high++;
      });
      within(`seed ${seed} even share`, even / deck.length, 0.38, 0.62);
      within(`seed ${seed} high share`, high / deck.length, 0.38, 0.62);
    });
    expect(problems).toEqual([]);
  });

  it('dual: sums of two numbers in range, short rows of arrows one apart when they differ', () => {
    const { problems, fail, within } = collector();
    const row = new RegExp(`^[LR]{${ARROW_ROW}}$`);
    decksOf('dual').forEach((deck, k) => {
      const seed = SEEDS[k];
      let even = 0;
      let match = 0;
      deck.forEach((t, i) => {
        if (t.stim.kind !== 'dual') {
          fail(`seed ${seed} trial ${i}: not a dual trial`);
          return;
        }
        const { a, b, top, bottom } = t.stim;
        if (a < ADDEND_MIN || a > ADDEND_MAX || b < ADDEND_MIN || b > ADDEND_MAX)
          fail(`seed ${seed} trial ${i}: ${a} + ${b}`);
        if (!row.test(top) || !row.test(bottom))
          fail(`seed ${seed} trial ${i}: rows ${top} ${bottom}`);
        let apart = 0;
        for (let j = 0; j < top.length; j++) if (top[j] !== bottom[j]) apart++;
        if (apart > 1) fail(`seed ${seed} trial ${i}: rows ${apart} apart`);
        if (apart === 0) match++;
        if ((a + b) % 2 === 0) even++;
      });
      within(`seed ${seed} even sums`, even / deck.length, 0.38, 0.62);
      within(`seed ${seed} matching rows`, match / deck.length, 0.38, 0.62);
    });
    expect(problems).toEqual([]);
  });
});

describe('marking', () => {
  const digit = (d: number): Trial['stim'] => ({ kind: 'digit', digit: d });
  const dual = (a: number, b: number, top: string, bottom: string): Trial['stim'] => ({
    kind: 'dual',
    a,
    b,
    top,
    bottom,
  });
  it('classic: odd and low are left, even and high are right', () => {
    expect([1, 2, 3, 4, 6, 7, 8, 9].map((d) => answerUnder(digit(d), 0))).toEqual([
      'left',
      'right',
      'left',
      'right',
      'right',
      'left',
      'right',
      'left',
    ]);
    expect([1, 2, 3, 4, 6, 7, 8, 9].map((d) => answerUnder(digit(d), 1))).toEqual([
      'left',
      'left',
      'left',
      'left',
      'right',
      'right',
      'right',
      'right',
    ]);
  });
  it('dual: yes (right) for an even sum or matching rows, no (left) otherwise', () => {
    expect(answerUnder(dual(7, 8, 'LLRL', 'LLRL'), 0)).toBe('left');
    expect(answerUnder(dual(7, 9, 'LLRL', 'LLRL'), 0)).toBe('right');
    expect(answerUnder(dual(7, 9, 'LLRL', 'LLRL'), 1)).toBe('right');
    expect(answerUnder(dual(7, 9, 'LLRL', 'LRRL'), 1)).toBe('left');
    const t: Trial = { task: 1, sw: 0, stim: dual(7, 9, 'LLRL', 'LRRL') };
    expect([answerOf(t), distractorOf(t)]).toEqual(['left', 'right']);
  });
});

describe('the run', () => {
  it('counts down, then shows the first trial at exactly the end of the countdown', () => {
    let s = initRun('classic', 3, 0);
    expect([s.phase, s.frame]).toEqual(['countdown', 3]);
    expect(runReducer(s, press('left', 500))).toBe(s);
    s = runReducer(s, tick(1500));
    expect(s.frame).toBe(2);
    expect(runReducer(s, tick(1600))).toBe(s);
    s = runReducer(s, tick(COUNTDOWN_MS + 70));
    expect([s.phase, s.phaseAt, s.startAt, s.index, s.second]).toEqual([
      'trial',
      COUNTDOWN_MS,
      COUNTDOWN_MS,
      0,
      90,
    ]);
    expect(currentTrial(s)).toEqual(s.deck[0]);
    expect(nextEventAt(s)).toBe(COUNTDOWN_MS + TASK_SWITCH_WINDOW_MS);
    // A tick within the same second changes nothing.
    expect(runReducer(s, tick(COUNTDOWN_MS + 150))).toBe(s);
    expect(runReducer(s, tick(COUNTDOWN_MS + 1001)).second).toBe(89);
  });

  it('marks right and wrong answers, ignores presses in the blank and too soon, times out', () => {
    let now = COUNTDOWN_MS;
    let s = started('classic', 11);
    const at = (i: number) => s.deck[i] as Trial;
    // Right in 640 ms.
    now += 640.5;
    s = runReducer(s, press(answerOf(at(0)), now));
    expect(s.phase).toBe('blank');
    expect(s.trials).toEqual([{ task: at(0).task, sw: 0, out: 'r', ms: 640 }]);
    expect(s.mark?.out).toBe('r');
    expect(currentTrial(s)).toBeNull();
    // A press during the blank does nothing.
    const blank = s;
    s = runReducer(s, press('left', now + 100));
    expect(s.trials).toBe(blank.trials);
    expect(s.phase).toBe('blank');
    // The next trial after exactly 250 ms.
    s = runReducer(s, tick(now + 300));
    expect([s.phase, s.index, s.phaseAt]).toEqual(['trial', 1, now + TASK_SWITCH_BLANK_MS]);
    now += TASK_SWITCH_BLANK_MS;
    // The mark is still up 300 ms after the answer, gone after MARK_MS.
    expect(s.mark).not.toBeNull();
    // Too soon to be a response.
    expect(runReducer(s, press('left', now + 60)).trials).toHaveLength(1);
    // Wrong in 1.2 s.
    now += 1200;
    s = runReducer(s, press(flip(answerOf(at(1))), now));
    expect(s.trials[1]).toEqual({ task: at(1).task, sw: at(1).sw, out: 'w', ms: 1200 });
    s = runReducer(s, tick(now + MARK_MS));
    expect(s.mark).toBeNull();
    // No answer: the window runs out and the next trial comes after its blank.
    now += TASK_SWITCH_BLANK_MS;
    s = runReducer(s, tick(now + TASK_SWITCH_WINDOW_MS + TASK_SWITCH_BLANK_MS + 10));
    expect(s.trials[2]).toEqual({ task: at(2).task, sw: at(2).sw, out: 't', ms: 3000 });
    expect([s.phase, s.index]).toEqual(['trial', 3]);
    expect(s.phaseAt).toBe(now + TASK_SWITCH_WINDOW_MS + TASK_SWITCH_BLANK_MS);
    expect(scoreOf(s)).toBe(-1);
    expectAccepted(s, 'classic', s.phaseAt);
  });

  it('catches up several timeouts in one late tick', () => {
    let s = started('dual', 4);
    s = runReducer(s, tick(COUNTDOWN_MS + 3 * (TASK_SWITCH_WINDOW_MS + TASK_SWITCH_BLANK_MS)));
    expect(s.trials.map((t) => t.out)).toEqual(['t', 't', 't']);
    expect([s.phase, s.index]).toEqual(['trial', 3]);
  });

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
      // 90 s in steps of 650 ms: 138 answers end at 89.7 s; the 139th trial is cut off.
      const r = expectAccepted(s, mode, COUNTDOWN_MS + TASK_SWITCH_DURATION_MS);
      expect(r.trials).toHaveLength(138);
      expect(r.trials.every((t) => t.out === 'r' && t.ms === 400)).toBe(true);
      expect(scoreOf(s)).toBe(138);
      expect(r.trials.map((t) => t.task)).toEqual(s.deck.slice(0, 138).map((t) => t.task));
      const sum = summarize(r);
      expect(sum.switchCost).toBe(0);
      expect(sum.all.accuracy).toBe(1);
    });

  it('a bad run: slow on switches, wrong half the time, scores below zero and is accepted', () => {
    let s = started('classic', 9);
    let now = COUNTDOWN_MS;
    let i = 0;
    while (s.phase !== 'over') {
      const t = currentTrial(s);
      if (t) {
        now += t.sw ? 900 : 500;
        s = runReducer(s, press(i++ % 3 === 0 ? answerOf(t) : flip(answerOf(t)), now));
      } else {
        now += TASK_SWITCH_BLANK_MS;
        s = runReducer(s, tick(now));
      }
    }
    const r = expectAccepted(s, 'classic', COUNTDOWN_MS + TASK_SWITCH_DURATION_MS);
    expect(scoreOf(s)).toBeLessThan(0);
    const sum = summarize(r);
    expect(sum.switchCost).toBe(400);
    expect(advice(sum).join(' ')).toMatch(/Slow down/);
    expect(advice(sum).join(' ')).toMatch(/Read the cue first/);
  });

  it('a run left alone times out to the end', () => {
    let s = started('dual', 2);
    s = runReducer(s, tick(COUNTDOWN_MS + TASK_SWITCH_DURATION_MS + 50));
    expect(s.phase).toBe('over');
    const r = expectAccepted(s, 'dual', COUNTDOWN_MS + TASK_SWITCH_DURATION_MS);
    // 27 trials of 3.25 s end at 87.75 s; the 28th's window would end past 90 s.
    expect(r.trials).toHaveLength(27);
    expect(scoreOf(s)).toBe(-27);
    expect(advice(summarize(r)).join(' ')).toMatch(/27 trials ran out of time/);
  });

  it('stop: nothing to report before an answer, the trials so far after one', () => {
    let s = runReducer(initRun('classic', 1, 0), { type: 'stop' });
    expect([s.phase, resultOf(s)]).toEqual(['over', null]);
    expect(runReducer(s, tick(99_999))).toBe(s);
    s = started('classic', 1);
    expect(resultOf(runReducer(s, { type: 'stop' }))).toBeNull();
    s = runReducer(s, press(answerOf(s.deck[0] as Trial), COUNTDOWN_MS + 500));
    s = runReducer(s, tick(COUNTDOWN_MS + 800));
    s = runReducer(s, { type: 'stop' });
    expect(s.phase).toBe('over');
    expect(runReducer(s, press('left', COUNTDOWN_MS + 1000))).toBe(s);
    expect(expectAccepted(s, 'classic', 1000).trials).toHaveLength(1);
  });
});

describe('the review', () => {
  it('reads accuracy, times and the switch cost from right answers, the first trial aside', () => {
    const r: TaskSwitchResult = {
      trials: [
        { task: 0, sw: 0, out: 'r', ms: 2000 },
        { task: 0, sw: 0, out: 'r', ms: 500 },
        { task: 0, sw: 0, out: 'w', ms: 300 },
        { task: 1, sw: 1, out: 'r', ms: 900 },
        { task: 1, sw: 0, out: 'r', ms: 700 },
        { task: 0, sw: 1, out: 't', ms: 3000 },
        { task: 1, sw: 1, out: 'r', ms: 1100 },
      ],
    };
    const s = summarize(r);
    expect([s.all.right, s.all.wrong, s.all.timeouts, s.score]).toEqual([5, 1, 1, 3]);
    expect([s.repeat.n, s.repeat.meanMs, s.repeat.accuracy]).toEqual([3, 600, 2 / 3]);
    expect([s.switch.n, s.switch.meanMs, s.switch.accuracy]).toEqual([3, 1000, 2 / 3]);
    expect(s.switchCost).toBe(400);
    expect(s.byTask.map((g) => g.n)).toEqual([4, 3]);
    expect(s.answeredMs).toBe(917);
    const words = advice(s);
    expect(words.at(-1)).toMatch(/few hundred milliseconds/);
    expect(words[0]).toMatch(/too short/);
  });

  it('has no switch cost without right answers of both kinds', () => {
    const s = summarize({ trials: [{ task: 0, sw: 0, out: 'r', ms: 500 }] });
    expect(s.switchCost).toBeNull();
    expect(s.repeat.meanMs).toBeNull();
  });
});
