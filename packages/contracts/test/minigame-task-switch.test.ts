import { describe, expect, it } from 'vitest';
import {
  RecordMinigameRunRequest,
  TASK_SWITCH_BLANK_MS,
  TASK_SWITCH_MAX_TRIALS,
  TASK_SWITCH_WINDOW_MS,
  type TaskSwitchTrial,
  taskSwitch,
  taskSwitchScore,
} from '../src';

const t = (task: 0 | 1, sw: 0 | 1, out: 'r' | 'w' | 't', ms = 600): TaskSwitchTrial => ({
  task,
  sw,
  out,
  ms: out === 't' ? TASK_SWITCH_WINDOW_MS : ms,
});
const problems = (trials: TaskSwitchTrial[], elapsedMs = 93_000) =>
  taskSwitch.check?.({ trials }, 'classic', elapsedMs) ?? [];

/** Trials that switch task every `every` trials, all answered right in `ms`. */
function alternating(n: number, every = 2, ms = 600): TaskSwitchTrial[] {
  return Array.from({ length: n }, (_, i) => {
    const task = (Math.floor(i / every) % 2) as 0 | 1;
    return t(task, i > 0 && i % every === 0 ? 1 : 0, 'r', ms);
  });
}

describe('task switching', () => {
  it('allows as many trials as the quickest responses and blanks fit in 90 seconds', () => {
    expect(TASK_SWITCH_MAX_TRIALS).toBe(257);
    expect(TASK_SWITCH_MAX_TRIALS * 100 + (TASK_SWITCH_MAX_TRIALS - 1) * 250).toBeLessThanOrEqual(
      90_000,
    );
  });

  it('scores right answers less wrong ones and timeouts, below zero too', () => {
    expect(taskSwitchScore({ trials: [t(0, 0, 'r'), t(0, 0, 'r'), t(1, 1, 'w')] })).toBe(1);
    expect(taskSwitch.score({ trials: [t(0, 0, 't'), t(1, 1, 'w'), t(1, 0, 'r')] }, 'dual')).toBe(
      -1,
    );
    expect(taskSwitch.score({ trials: alternating(40) }, 'classic')).toBe(40);
  });

  it('accepts a run the game could produce', () => {
    const trials = [t(0, 0, 'r', 812), t(0, 0, 'w', 430), t(1, 1, 't'), t(1, 0, 'r', 1200)];
    expect(taskSwitch.result.safeParse({ trials }).success).toBe(true);
    expect(problems(trials)).toEqual([]);
    expect(problems(alternating(100), 93_000)).toEqual([]);
    const parsed = RecordMinigameRunRequest.safeParse({
      game: 'task-switch',
      mode: 'dual',
      result: { trials },
      elapsedMs: 20_000,
    });
    expect(parsed.success).toBe(true);
  });

  it('bounds what a result may hold', () => {
    const ok = (result: unknown) => taskSwitch.result.safeParse(result).success;
    expect(ok({ trials: [] })).toBe(false);
    expect(ok({ trials: [{ ...t(0, 0, 'r'), task: 2 }] })).toBe(false);
    expect(ok({ trials: [{ ...t(0, 0, 'r'), sw: true }] })).toBe(false);
    expect(ok({ trials: [{ ...t(0, 0, 'r'), out: 'right' }] })).toBe(false);
    expect(ok({ trials: [t(0, 0, 'r', 99)] })).toBe(false);
    expect(ok({ trials: [t(0, 0, 'r', 3001)] })).toBe(false);
    expect(ok({ trials: [t(0, 0, 'r', 600.5)] })).toBe(false);
    expect(ok({ trials: alternating(TASK_SWITCH_MAX_TRIALS, 2, 100) })).toBe(true);
    expect(ok({ trials: alternating(TASK_SWITCH_MAX_TRIALS + 1, 2, 100) })).toBe(false);
    expect(JSON.stringify({ trials: alternating(TASK_SWITCH_MAX_TRIALS) }).length).toBeLessThan(
      10_000,
    );
  });

  it('refuses more trials, or longer response times, than the time played allows', () => {
    // 100 trials of at least 100 ms with 250 ms blanks take at least 34.75 s.
    expect(problems(alternating(100, 2, 100), 25_000)).toEqual([
      '100 trials cannot be answered in 25 seconds',
    ]);
    expect(problems(alternating(100, 2, 100), 30_000)).toEqual([]);
    // 50 trials of 2 s each and their blanks take over 112 s.
    const slow = alternating(50, 2, 2000);
    expect(problems(slow, 93_000)).toEqual([
      'the response times add up to more than the time played',
    ]);
    expect(problems(slow, 50 * 2000 + 49 * TASK_SWITCH_BLANK_MS - 5_000)).toEqual([]);
  });

  it('refuses switch flags that do not follow the tasks, and runs longer than four', () => {
    expect(problems([t(0, 1, 'r')])).toEqual(['trial 1 is marked a switch but is not']);
    expect(problems([t(0, 0, 'r'), t(1, 0, 'r')])).toEqual([
      'trial 2 is marked a repeat but is not',
    ]);
    expect(problems([t(0, 0, 'r'), t(0, 1, 'r')])).toEqual([
      'trial 2 is marked a switch but is not',
    ]);
    expect(problems(alternating(10, 4))).toEqual([]);
    expect(problems(alternating(9, 5))).toEqual(['trial 5 repeats a task more than 4 times']);
  });

  it('refuses a timeout that is not the full window, and an answer that is', () => {
    expect(problems([{ task: 0, sw: 0, out: 't', ms: 2000 }])).toEqual([
      'trial 1 timed out before its window ended',
    ]);
    expect(problems([{ task: 0, sw: 0, out: 'w', ms: TASK_SWITCH_WINDOW_MS }])).toEqual([
      'trial 1 was answered after its window ended',
    ]);
  });
});
