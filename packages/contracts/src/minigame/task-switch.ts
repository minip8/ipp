import { z } from 'zod';
import { defineMinigame } from './spec';

export const TASK_SWITCH_DURATION_MS = 90_000;
export const TASK_SWITCH_WINDOW_MS = 3_000;
export const TASK_SWITCH_BLANK_MS = 250;
export const TASK_SWITCH_MIN_RESPONSE_MS = 100;
/** The longest a task repeats before it must switch. */
export const TASK_SWITCH_MAX_RUN = 4;
export const TASK_SWITCH_MAX_TRIALS = Math.floor(
  (TASK_SWITCH_DURATION_MS + TASK_SWITCH_BLANK_MS) /
    (TASK_SWITCH_MIN_RESPONSE_MS + TASK_SWITCH_BLANK_MS),
);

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
  maxElapsedMs: () => 3_000 + TASK_SWITCH_DURATION_MS,
});
