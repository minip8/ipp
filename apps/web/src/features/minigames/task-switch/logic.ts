/**
 * Task switching, in the browser: the trials (a pure function of the seed), the run as a reducer
 * driven by the clock and the two answer keys, and what the review reads from a result. The
 * timings, the score and what a result may hold are the contract's (`taskSwitch`).
 *
 * Every trial cues one of two tasks. In `classic` a digit (1 to 9, never 5) is judged odd or even
 * (task 0) or low or high (task 1); in `dual` a sum of two numbers is judged even or not (task 0)
 * and two rows of arrows the same or not (task 1), and only the highlighted panel counts. The
 * left answer is odd, low or no; the right one even, high or yes.
 */
import {
  TASK_SWITCH_BLANK_MS,
  TASK_SWITCH_DURATION_MS,
  TASK_SWITCH_MAX_RUN,
  TASK_SWITCH_MAX_TRIALS,
  TASK_SWITCH_MIN_RESPONSE_MS,
  TASK_SWITCH_WINDOW_MS,
  type TaskSwitchResult,
  type TaskSwitchTrial,
  taskSwitchScore,
} from '@ipp/contracts';
import { COUNTDOWN_MS, countdownDigit } from '../shell/logic';
import { Rng, shuffled } from '../shell/rng';

/** How long the mark of an answer stays up. It never holds back the next trial. */
export const MARK_MS = 600;
/** Arrows in each row of the `dual` mode's bottom panel. */
export const ARROW_ROW = 4;
/** The numbers of a sum, each in this range. */
export const ADDEND_MIN = 2;
export const ADDEND_MAX = 9;

export type Task = 0 | 1;
export type Side = 'left' | 'right';

export interface DigitStim {
  kind: 'digit';
  digit: number;
}
export interface DualStim {
  kind: 'dual';
  a: number;
  b: number;
  /** Two rows of arrows, `L` and `R`, the same or one arrow apart. */
  top: string;
  bottom: string;
}
export interface Trial {
  task: Task;
  /** 1 when the task differs from the trial before's. */
  sw: 0 | 1;
  stim: DigitStim | DualStim;
}

type Pair = readonly [string, string];
const byMode =
  <T>(table: { classic: T; dual: T }) =>
  (mode: string): T =>
    mode === 'dual' ? table.dual : table.classic;

/** What each task asks, by mode. */
export const cues = byMode<Pair>({
  classic: ['Odd or even?', 'Low or high?'],
  dual: ['Is the sum even?', 'Do the rows match?'],
});
/** The answer buttons' words for each task, left then right. */
const LABELS = byMode<readonly [Pair, Pair]>({
  classic: [
    ['Odd', 'Even'],
    ['Low', 'High'],
  ],
  dual: [
    ['No', 'Yes'],
    ['No', 'Yes'],
  ],
});
/** Each task's short name for the review. */
export const taskNames = byMode<Pair>({
  classic: ['Odd or even', 'Low or high'],
  dual: ['Sum even', 'Rows match'],
});

export const cue = (mode: string, task: Task) => cues(mode)[task];
export const labels = (mode: string, task: Task) => LABELS(mode)[task];

/** The right answer of a trial under one of the two tasks (its own, or the other's). */
export function answerUnder(stim: Trial['stim'], task: Task): Side {
  if (stim.kind === 'digit')
    return (task === 0 ? stim.digit % 2 === 0 : stim.digit > 5) ? 'right' : 'left';
  return (task === 0 ? (stim.a + stim.b) % 2 === 0 : stim.top === stim.bottom) ? 'right' : 'left';
}
export const answerOf = (t: Trial): Side => answerUnder(t.stim, t.task);
/** What the task not cued would answer: the pull the wrong way when it differs. */
export const distractorOf = (t: Trial): Side => answerUnder(t.stim, t.task === 0 ? 1 : 0);

const sub = (seed: number, salt: number) => new Rng((seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0);

/** An endless run of true and false, exactly half each in every eight. */
function balanced(rng: Rng): () => boolean {
  let bag: boolean[] = [];
  return () => {
    if (bag.length === 0) bag = shuffled([true, true, true, true, false, false, false, false], rng);
    return bag.pop() as boolean;
  };
}

/**
 * The tasks of a run. Runs of the same task are 1 to 4 long, drawn from a shuffled bag of
 * two of each, so a switch comes on 2 of every 5 trials (the first trial is neither) and
 * never later than the fifth.
 */
function taskOrder(seed: number, count: number): Task[] {
  const rng = sub(seed, 1);
  let task = rng.int(0, 1) as Task;
  const out: Task[] = [];
  let bag: number[] = [];
  while (out.length < count) {
    if (bag.length === 0) bag = shuffled([1, 1, 2, 2, 3, 3, 4, 4], rng);
    const run = Math.min(bag.pop() as number, TASK_SWITCH_MAX_RUN);
    for (let i = 0; i < run && out.length < count; i++) out.push(task);
    task = task === 0 ? 1 : 0;
  }
  return out;
}

const DIGITS: Record<string, readonly [number, number]> = {
  // Keyed by even, high.
  'false,false': [1, 3],
  'true,false': [2, 4],
  'false,true': [7, 9],
  'true,true': [6, 8],
};

/**
 * Every trial a run can reach, a function of the mode and the seed alone: one more than the
 * most that 90 seconds allows, since the clock may end during a trial that is never recorded.
 * The cued task's answer and the other task's come from two balanced streams of their own, so
 * the right answer is left on half the trials and the other task agrees with it on about half.
 */
export function trialsFor(mode: string, seed: number): Trial[] {
  const count = TASK_SWITCH_MAX_TRIALS + 1;
  const tasks = taskOrder(seed, count);
  const pick = sub(seed, 2);
  const cued = balanced(sub(seed, 3));
  const other = balanced(sub(seed, 4));
  const out: Trial[] = [];
  let lastDigit = 0;
  tasks.forEach((task, i) => {
    const sw = i > 0 && tasks[i - 1] !== task ? 1 : 0;
    // p: even (or the sum even); q: high (or the rows matching).
    const c = cued();
    const o = other();
    const p = task === 0 ? c : o;
    const q = task === 0 ? o : c;
    if (mode === 'dual') {
      const a = pick.int(ADDEND_MIN, ADDEND_MAX);
      const b = pick.intWhere(ADDEND_MIN, ADDEND_MAX, (n) => ((a + n) % 2 === 0) === p);
      const top = Array.from({ length: ARROW_ROW }, () => (pick.chance(0.5) ? 'L' : 'R')).join('');
      let bottom = top;
      if (!q) {
        const at = pick.int(0, ARROW_ROW - 1);
        bottom = top.slice(0, at) + (top[at] === 'L' ? 'R' : 'L') + top.slice(at + 1);
      }
      out.push({ task, sw, stim: { kind: 'dual', a, b, top, bottom } });
    } else {
      const cell = DIGITS[`${p},${q}`] as readonly [number, number];
      // Never the same digit twice running, so every trial is a change on the screen.
      let digit = cell[pick.int(0, 1)] as number;
      if (digit === lastDigit) digit = digit === cell[0] ? cell[1] : cell[0];
      lastDigit = digit;
      out.push({ task, sw, stim: { kind: 'digit', digit } });
    }
  });
  return out;
}

// ---------------------------------------------------------------- the run

export type Phase = 'countdown' | 'trial' | 'blank' | 'over';

export interface RunState {
  mode: string;
  seed: number;
  deck: Trial[];
  phase: Phase;
  /** When the phase began: the stimulus's onset during a trial, the answer's during a blank. */
  phaseAt: number;
  /** The countdown's digit. */
  frame: number;
  /** When the 90 seconds began (set as the countdown ends). */
  startAt: number;
  /** The whole seconds left, as the clock shows them. */
  second: number;
  /** The trial on screen, or the next one during a blank. */
  index: number;
  trials: TaskSwitchTrial[];
  /** The mark of the last answer, while it shows. */
  mark: { out: TaskSwitchTrial['out']; at: number } | null;
}

export type RunAction =
  | { type: 'tick'; now: number }
  | { type: 'answer'; side: Side; now: number }
  | { type: 'stop' };

export const initRun = (mode: string, seed: number, now: number): RunState => ({
  mode,
  seed,
  deck: trialsFor(mode, seed),
  phase: 'countdown',
  phaseAt: now,
  frame: 3,
  startAt: 0,
  second: TASK_SWITCH_DURATION_MS / 1000,
  index: 0,
  trials: [],
  mark: null,
});

export const endAt = (s: RunState) => s.startAt + TASK_SWITCH_DURATION_MS;
export const currentTrial = (s: RunState): Trial | null =>
  s.phase === 'trial' ? (s.deck[s.index] ?? null) : null;
export const scoreOf = (s: RunState) => taskSwitchScore({ trials: s.trials });

/** When something next happens by itself (a blank ends, a window runs out, the clock ends). */
export function nextEventAt(s: RunState): number | null {
  if (s.phase === 'countdown') return s.phaseAt + COUNTDOWN_MS;
  if (s.phase === 'trial') return Math.min(s.phaseAt + TASK_SWITCH_WINDOW_MS, endAt(s));
  if (s.phase === 'blank') return Math.min(s.phaseAt + TASK_SWITCH_BLANK_MS, endAt(s));
  return null;
}

/** Time moves on to `now`: windows run out, blanks end, the clock ends, in the order they fall. */
function advance(s0: RunState, now: number): RunState {
  const s = { ...s0 };
  const end = endAt(s);
  for (;;) {
    if (s.phase === 'trial') {
      const due = s.phaseAt + TASK_SWITCH_WINDOW_MS;
      if (due > now || due >= end) break;
      const t = s.deck[s.index] as Trial;
      s.trials = [...s.trials, { task: t.task, sw: t.sw, out: 't', ms: TASK_SWITCH_WINDOW_MS }];
      s.mark = { out: 't', at: due };
      s.phase = 'blank';
      s.phaseAt = due;
    } else if (s.phase === 'blank') {
      const due = s.phaseAt + TASK_SWITCH_BLANK_MS;
      if (due > now || due >= end) break;
      s.phase = 'trial';
      s.phaseAt = due;
      s.index += 1;
      if (s.index >= s.deck.length) break;
    } else break;
  }
  if (now >= end || s.index >= s.deck.length) {
    s.phase = 'over';
    s.phaseAt = Math.min(now, end);
  }
  s.second = Math.max(0, Math.ceil((end - now) / 1000));
  if (s.mark && now >= s.mark.at + MARK_MS) s.mark = null;
  const same =
    s.phase === s0.phase &&
    s.phaseAt === s0.phaseAt &&
    s.second === s0.second &&
    s.index === s0.index &&
    s.trials === s0.trials &&
    s.mark === s0.mark;
  return same ? s0 : s;
}

function tick(s: RunState, now: number): RunState {
  if (s.phase === 'countdown') {
    const digit = countdownDigit(now - s.phaseAt);
    if (digit !== null) return digit === s.frame ? s : { ...s, frame: digit };
    const start = s.phaseAt + COUNTDOWN_MS;
    return advance({ ...s, phase: 'trial', phaseAt: start, startAt: start, index: 0 }, now);
  }
  return advance(s, now);
}

function answer(s0: RunState, side: Side, now: number): RunState {
  const s = tick(s0, now);
  const t = currentTrial(s);
  // Nothing on screen (the blank, the countdown), or too soon after it appeared to be a response.
  if (!t || now - s.phaseAt < TASK_SWITCH_MIN_RESPONSE_MS) return s;
  const out = side === answerOf(t) ? 'r' : 'w';
  return {
    ...s,
    phase: 'blank',
    phaseAt: now,
    trials: [...s.trials, { task: t.task, sw: t.sw, out, ms: Math.floor(now - s.phaseAt) }],
    mark: { out, at: now },
  };
}

export function runReducer(s: RunState, a: RunAction): RunState {
  if (s.phase === 'over') return s;
  switch (a.type) {
    case 'tick':
      return tick(s, a.now);
    case 'answer':
      return answer(s, a.side, a.now);
    case 'stop':
      return { ...s, phase: 'over' };
  }
}

/** What the run reports: null when it was stopped before a trial was answered or timed out. */
export const resultOf = (s: RunState): TaskSwitchResult | null =>
  s.trials.length > 0 ? { trials: s.trials } : null;

// ---------------------------------------------------------------- the review

export interface Group {
  n: number;
  right: number;
  wrong: number;
  timeouts: number;
  /** Right answers over all trials of the group, or null when it has none. */
  accuracy: number | null;
  /** Mean response time of the right answers, whole ms, or null when there are none. */
  meanMs: number | null;
}

function group(trials: readonly TaskSwitchTrial[]): Group {
  const right = trials.filter((t) => t.out === 'r');
  return {
    n: trials.length,
    right: right.length,
    wrong: trials.filter((t) => t.out === 'w').length,
    timeouts: trials.filter((t) => t.out === 't').length,
    accuracy: trials.length ? right.length / trials.length : null,
    meanMs: right.length ? Math.round(right.reduce((s, t) => s + t.ms, 0) / right.length) : null,
  };
}

export interface Summary {
  all: Group;
  /** Trials after the first that kept the task, and that changed it. */
  repeat: Group;
  switch: Group;
  /** Mean switch time less mean repeat time, right answers only; null without both. */
  switchCost: number | null;
  /** Each task's trials. */
  byTask: [Group, Group];
  /** Mean time of every answer given (right or wrong), or null when none was. */
  answeredMs: number | null;
  score: number;
}

export function summarize(r: TaskSwitchResult): Summary {
  const later = r.trials.slice(1);
  const repeat = group(later.filter((t) => t.sw === 0));
  const sw = group(later.filter((t) => t.sw === 1));
  const answered = r.trials.filter((t) => t.out !== 't');
  return {
    all: group(r.trials),
    repeat,
    switch: sw,
    switchCost: repeat.meanMs !== null && sw.meanMs !== null ? sw.meanMs - repeat.meanMs : null,
    byTask: [
      group(r.trials.filter((t) => t.task === 0)),
      group(r.trials.filter((t) => t.task === 1)),
    ],
    answeredMs: answered.length
      ? Math.round(answered.reduce((s, t) => s + t.ms, 0) / answered.length)
      : null,
    score: taskSwitchScore(r),
  };
}

export const percent = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)}%`);

/** A large switch cost, in ms: well over what practice brings it down to. */
export const LARGE_COST_MS = 250;

/** What to work on, from how the run went: a few short paragraphs, the most pressing first. */
export function advice(s: Summary): string[] {
  const out: string[] = [];
  const { all } = s;
  if (all.n < 15)
    out.push(
      'That was too short a run to read much from. Play the full 90 seconds: the switch cost needs a few dozen trials of each kind.',
    );
  if (all.timeouts >= Math.max(2, all.n * 0.05))
    out.push(
      `${all.timeouts} trials ran out of time. A timeout costs the same point as a wrong answer, and a guess is right half the time, so always answer inside the 3 seconds.`,
    );
  const errorRate = all.right + all.wrong ? all.wrong / (all.right + all.wrong) : 0;
  if (errorRate >= 0.15 && s.answeredMs !== null && s.answeredMs < 750)
    out.push(
      `You answered quickly (${s.answeredMs} ms on average) but ${percent(errorRate)} of your answers were wrong. Slow down a little: each wrong answer made right is worth two points, far more than the tenth of a second it costs.`,
    );
  if (
    s.repeat.accuracy !== null &&
    s.switch.accuracy !== null &&
    s.repeat.n >= 5 &&
    s.switch.n >= 5 &&
    s.switch.accuracy < s.repeat.accuracy - 0.1
  )
    out.push(
      `Your mistakes come on the switches (${percent(s.switch.accuracy)} right against ${percent(s.repeat.accuracy)} on repeats): you answered by the previous rule. Read the cue before you look at the stimulus.`,
    );
  if (s.switchCost !== null && s.switchCost >= LARGE_COST_MS)
    out.push(
      `A switch costs you ${s.switchCost} ms. Read the cue first, every time, even when you expect it to be the same; then decide.`,
    );
  else if (
    out.length === 0 &&
    s.switchCost !== null &&
    all.accuracy !== null &&
    all.accuracy >= 0.9
  )
    out.push(
      'Accurate, and switching costs you little. Now push the pace: answer as soon as you know, and keep the accuracy.',
    );
  else if (out.length === 0)
    out.push('Keep each answer to one look: the cue, then the stimulus, then the key.');
  out.push(
    'A typical switch cost is a few hundred milliseconds at first, and it shrinks with practice.',
  );
  return out;
}
