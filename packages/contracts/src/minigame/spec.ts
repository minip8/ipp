/**
 * What every assessment game declares. A game (a "minigame" in the code: `QuantGame` is the
 * market-making game of a quant round, a different thing) is generated, played and marked in the
 * browser, like the mental math drill; the server stores the result of each finished run for the
 * user's own history and bests. A game's spec is its half of that contract: the modes it is
 * played in, what a finished run reports, and the score that report is worth. The client's score
 * is never taken: the API parses the result with `result`, runs `check`, and computes `score`.
 *
 * One file per game beside this one, registered in `./index.ts`.
 */
import type { z } from 'zod';

/** Every game, in the order the lobby lists them inside their groups. */
export const MINIGAMES = [
  'arithmetic-sprint',
  'sequences',
  'fair-stake',
  'quick-estimates',
  'digit-span',
  'grid-memory',
  'task-switch',
  'flanker',
  'code-compare',
  'go-or-hold',
  'stop-the-needle',
  'intercept',
  'tower',
  'target-number',
  'deduction',
  'sliding-blocks',
  'shape-code',
  'missing-shape',
  'rotation',
  'balloon',
  'intervals',
  'likelihood',
  'order-book',
  'best-bet',
] as const;
export type Minigame = (typeof MINIGAMES)[number];

/** What a game exercises: the lobby's sections, in order. */
export const MINIGAME_GROUPS = ['speed', 'memory', 'attention', 'planning', 'judgement'] as const;
export type MinigameGroup = (typeof MINIGAME_GROUPS)[number];

export const MINIGAME_GROUP_INFO: Record<MinigameGroup, { label: string; hint: string }> = {
  speed: {
    label: 'Speed tests',
    hint: 'The timed arithmetic and sequence tests most trading firms open with.',
  },
  memory: { label: 'Memory', hint: 'Hold digits and positions in mind, then give them back.' },
  attention: {
    label: 'Attention and reaction',
    hint: 'Answer fast while the rule changes or something pulls the other way.',
  },
  planning: {
    label: 'Planning and deduction',
    hint: 'Think the moves through before making them.',
  },
  judgement: {
    label: 'Risk and probability',
    hint: 'Decide under uncertainty: when to stop, how likely, how sure.',
  },
};

/** One way of playing a game. Bests are kept per mode: runs of different modes are not comparable. */
export interface MinigameMode {
  /** Kebab case, unique within the game, never reused for something else (stored with each run). */
  id: string;
  label: string;
  /** One line under the choice: what this mode changes. */
  hint: string;
}

export interface MinigameSpec<R = unknown> {
  id: Minigame;
  title: string;
  /** One sentence for the lobby card and the top of the game's page. */
  blurb: string;
  group: MinigameGroup;
  /** The first is the default. */
  modes: readonly [MinigameMode, ...MinigameMode[]];
  /**
   * What a finished run reports. It bounds everything (array lengths, counts, times), so that a
   * stored result is small, and refuses what no run of the game could produce.
   */
  result: z.ZodType<R>;
  /**
   * Checks that need the mode or the time played (more answers than the mode has questions, more
   * than anyone gives in the time). Each string is a problem; none means the result stands.
   */
  check?(result: R, mode: string, elapsedMs: number): string[];
  /** The score of a result, a whole number, higher is better. The only score there is. */
  score(result: R, mode: string): number;
  /** What the score counts, after the number: "points", "digits". */
  scoreUnit: string;
  /** The longest a run of the mode can last, in milliseconds, its clock and countdowns included. */
  maxElapsedMs(mode: string): number;
}

const MODE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A game's spec, checked once as the module loads (a typo in a mode id fails every test). */
export function defineMinigame<R>(spec: MinigameSpec<R>): MinigameSpec<R> {
  const seen = new Set<string>();
  for (const m of spec.modes) {
    if (!MODE_ID.test(m.id) || m.id.length > 40)
      throw new Error(`${spec.id}: "${m.id}" is not a mode id`);
    if (seen.has(m.id)) throw new Error(`${spec.id}: mode "${m.id}" is listed twice`);
    seen.add(m.id);
  }
  return spec;
}

export const minigameMode = (spec: Pick<MinigameSpec, 'modes'>, id: string) =>
  spec.modes.find((m) => m.id === id) ?? null;

/** How far past its longest a run may report (the last answer, a slow tab). */
export const MINIGAME_GRACE_MS = 5_000;
