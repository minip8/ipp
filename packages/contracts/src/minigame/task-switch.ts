/**
 * Task switching: on each trial a cue says which of two rules to answer by (odd or even, low or
 * high; or, with two panels, which panel's question), and the rule keeps changing. A 90 second
 * clock; each trial has a 3 second window and 250 ms of blank before the next. A right answer
 * scores 1, a wrong one or no answer costs 1. The review reads the switch cost: how much slower
 * the trials that change rule are than the ones that repeat it.
 */
import { z } from 'zod';
import { defineMinigame } from './spec';

export const TASK_SWITCH_DURATION_MS = 90_000;
/** How long a trial waits for an answer before it counts as timed out. */
export const TASK_SWITCH_WINDOW_MS = 3_000;
/** The blank between two trials (none before the first). */
export const TASK_SWITCH_BLANK_MS = 250;
/** A press sooner than this after the stimulus is too early to be a response, and is ignored. */
export const TASK_SWITCH_MIN_RESPONSE_MS = 100;
/** The longest a task repeats before it must switch. */
export const TASK_SWITCH_MAX_RUN = 4;
/** The most trials 90 seconds allows: each takes at least the quickest response and a blank. */
export const TASK_SWITCH_MAX_TRIALS = Math.floor(
  (TASK_SWITCH_DURATION_MS + TASK_SWITCH_BLANK_MS) /
    (TASK_SWITCH_MIN_RESPONSE_MS + TASK_SWITCH_BLANK_MS),
);

export const TASK_SWITCH_MODES = ['classic', 'dual'] as const;
export type TaskSwitchMode = (typeof TASK_SWITCH_MODES)[number];

/**
 * One trial, kept short (a full run is a few hundred of them): `task` is which rule was cued
 * (0 or 1, the mode's first or second), `sw` is 1 when it differs from the trial before, `out`
 * is right, wrong or timed out, `ms` the response time in whole milliseconds from the stimulus
 * (the full window on a timeout).
 */
export const TaskSwitchTrial = z.object({
  task: z.union([z.literal(0), z.literal(1)]),
  sw: z.union([z.literal(0), z.literal(1)]),
  out: z.enum(['r', 'w', 't']),
  ms: z.int().min(TASK_SWITCH_MIN_RESPONSE_MS).max(TASK_SWITCH_WINDOW_MS),
});
export type TaskSwitchTrial = z.infer<typeof TaskSwitchTrial>;

export const TaskSwitchResult = z.object({
  trials: z.array(TaskSwitchTrial).min(1).max(TASK_SWITCH_MAX_TRIALS),
});
export type TaskSwitchResult = z.infer<typeof TaskSwitchResult>;

/** Right answers less wrong ones and timeouts. */
export const taskSwitchScore = (r: TaskSwitchResult) =>
  r.trials.reduce((s, t) => s + (t.out === 'r' ? 1 : -1), 0);

export const taskSwitch = defineMinigame<TaskSwitchResult>({
  id: 'task-switch',
  title: 'Task switching',
  blurb:
    'A cue says which rule to answer by, and the rule keeps changing. Answer fast and by the cue.',
  group: 'attention',
  modes: [
    {
      id: 'classic',
      label: 'Digits',
      hint: 'Odd or even, low or high: one digit, the question changes.',
    },
    {
      id: 'dual',
      label: 'Sums and arrows',
      hint: 'Two panels change every trial: answer the highlighted one.',
    },
  ],
  result: TaskSwitchResult,
  check(result, _mode, elapsedMs) {
    const problems: string[] = [];
    const { trials } = result;
    const n = trials.length;
    const budget = elapsedMs + 5_000;
    const blanks = (n - 1) * TASK_SWITCH_BLANK_MS;
    if (n * TASK_SWITCH_MIN_RESPONSE_MS + blanks > budget)
      problems.push(`${n} trials cannot be answered in ${Math.round(elapsedMs / 1000)} seconds`);
    else if (trials.reduce((s, t) => s + t.ms, 0) + blanks > budget)
      problems.push('the response times add up to more than the time played');
    let run = 0;
    trials.forEach((t, i) => {
      const prev = trials[i - 1];
      const switched = prev !== undefined && prev.task !== t.task;
      if (t.sw !== (switched ? 1 : 0))
        problems.push(`trial ${i + 1} is marked ${t.sw ? 'a switch' : 'a repeat'} but is not`);
      run = switched || !prev ? 1 : run + 1;
      if (run > TASK_SWITCH_MAX_RUN)
        problems.push(`trial ${i + 1} repeats a task more than ${TASK_SWITCH_MAX_RUN} times`);
      if ((t.out === 't') !== (t.ms === TASK_SWITCH_WINDOW_MS))
        problems.push(
          t.out === 't'
            ? `trial ${i + 1} timed out before its window ended`
            : `trial ${i + 1} was answered after its window ended`,
        );
    });
    return problems.slice(0, 3);
  },
  score: taskSwitchScore,
  scoreUnit: 'points',
  // The countdown and the clock.
  maxElapsedMs: () => 3_000 + TASK_SWITCH_DURATION_MS,
});
