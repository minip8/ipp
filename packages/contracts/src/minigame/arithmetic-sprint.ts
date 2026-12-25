import { z } from 'zod';
import { defineMinigame, MINIGAME_GRACE_MS } from './spec';

/** The public one-minute test. It is not in the spec's `modes`, so no run of it can be recorded. */
export const ARITHMETIC_SPRINT_TRIAL = 'trial-10';

const ARITHMETIC_SPRINT_MODES = {
  'choice-80': { questions: 80, clockMs: 8 * 60_000, typed: false },
  'choice-60': { questions: 60, clockMs: 6 * 60_000, typed: false },
  'typed-50': { questions: 50, clockMs: 5 * 60_000, typed: true },
  [ARITHMETIC_SPRINT_TRIAL]: { questions: 10, clockMs: 60_000, typed: false },
} as const;
type ArithmeticSprintMode = keyof typeof ARITHMETIC_SPRINT_MODES;

const ARITHMETIC_SPRINT_MAX_QUESTIONS = 80;

export const arithmeticSprintMode = (mode: string) =>
  ARITHMETIC_SPRINT_MODES[mode as ArithmeticSprintMode] ?? ARITHMETIC_SPRINT_MODES['choice-80'];

export const ARITHMETIC_SPRINT_KINDS = [
  'add-subtract',
  'multiply',
  'divide',
  'fractions',
  'percentages',
  'missing',
] as const;
export type ArithmeticSprintKind = (typeof ARITHMETIC_SPRINT_KINDS)[number];

const ARITHMETIC_SPRINT_MAX_ANSWERS_PER_SEC = 3;

export const ARITHMETIC_SPRINT_TEXT_MAX = 48;
export const ARITHMETIC_SPRINT_ANSWER_MAX = 20;

const Count = z.int().min(0).max(ARITHMETIC_SPRINT_MAX_QUESTIONS);

export const ArithmeticSprintKindCount = z.object({
  kind: z.enum(ARITHMETIC_SPRINT_KINDS),
  right: Count,
  wrong: Count,
  skipped: Count,
  ms: z.int().min(0).max(3_600_000),
});
export type ArithmeticSprintKindCount = z.infer<typeof ArithmeticSprintKindCount>;

export const ArithmeticSprintMissed = z.object({
  kind: z.enum(ARITHMETIC_SPRINT_KINDS),
  text: z.string().min(1).max(ARITHMETIC_SPRINT_TEXT_MAX),
  answer: z.string().min(1).max(ARITHMETIC_SPRINT_ANSWER_MAX),
  given: z.string().min(1).max(ARITHMETIC_SPRINT_ANSWER_MAX).nullable(),
});
export type ArithmeticSprintMissed = z.infer<typeof ArithmeticSprintMissed>;

export const ArithmeticSprintResult = z
  .object({
    byKind: z.array(ArithmeticSprintKindCount).min(1).max(ARITHMETIC_SPRINT_KINDS.length),
    missed: z.array(ArithmeticSprintMissed).max(ARITHMETIC_SPRINT_MAX_QUESTIONS),
    endedBy: z.enum(['done', 'time', 'stop']),
    playedMs: z
      .int()
      .min(0)
      .max(8 * 60_000),
  })
  .superRefine((r, ctx) => {
    const order = r.byKind.map((k) => ARITHMETIC_SPRINT_KINDS.indexOf(k.kind));
    if (order.some((o, i) => i > 0 && o <= (order[i - 1] ?? -1)))
      ctx.addIssue({ code: 'custom', message: 'kinds are repeated or out of order' });
    if (r.byKind.some((k) => k.right + k.wrong + k.skipped === 0))
      ctx.addIssue({ code: 'custom', message: 'a kind is listed with no questions' });
  });
export type ArithmeticSprintResult = z.infer<typeof ArithmeticSprintResult>;

interface ArithmeticSprintTotals {
  right: number;
  wrong: number;
  skipped: number;
  total: number;
}

export function arithmeticSprintTotals(r: ArithmeticSprintResult): ArithmeticSprintTotals {
  let right = 0;
  let wrong = 0;
  let skipped = 0;
  for (const k of r.byKind) {
    right += k.right;
    wrong += k.wrong;
    skipped += k.skipped;
  }
  return { right, wrong, skipped, total: right + wrong + skipped };
}

export const arithmeticSprintScore = (counts: { right: number; wrong: number }) =>
  counts.right - counts.wrong;

export const arithmeticSprint = defineMinigame<ArithmeticSprintResult>({
  id: 'arithmetic-sprint',
  title: 'Arithmetic sprint',
  blurb: 'A fixed set of arithmetic questions against the clock: +1 right, −1 wrong, 0 skipped.',
  group: 'speed',
  modes: [
    {
      id: 'choice-80',
      label: '80 in 8 minutes',
      hint: 'Four options a question, six seconds each on average.',
    },
    {
      id: 'choice-60',
      label: '60 in 6 minutes',
      hint: 'The same pace on a shorter test, four options a question.',
    },
    {
      id: 'typed-50',
      label: '50 in 5 minutes, typed',
      hint: 'No options to work back from: type each answer.',
    },
  ],
  result: ArithmeticSprintResult,
  check(result, mode, elapsedMs) {
    const m = arithmeticSprintMode(mode);
    const t = arithmeticSprintTotals(result);
    const problems: string[] = [];
    if (t.total > m.questions)
      problems.push(`${t.total} questions reached, the mode has ${m.questions}`);
    if (result.endedBy === 'done' && t.total !== m.questions)
      problems.push('the run ended on its last question before reaching it');
    if (result.endedBy !== 'done' && t.total >= m.questions)
      problems.push('every question was reached but the run did not end on the last');
    if (result.playedMs > m.clockMs) problems.push('the run is longer than its clock');
    if (result.endedBy === 'time' && result.playedMs !== m.clockMs)
      problems.push('the clock ran out before its time');
    if (result.playedMs > elapsedMs + MINIGAME_GRACE_MS)
      problems.push('more time played than the run lasted');
    const missedGiven = result.missed.filter((x) => x.given !== null).length;
    if (result.missed.length > t.wrong + t.skipped)
      problems.push('more questions listed as missed than were wrong or skipped');
    else if (missedGiven > t.wrong || result.missed.length - missedGiven > t.skipped)
      problems.push('the missed questions do not match the counts');
    // Against the time actually played, so a run stopped early cannot claim a full run's answers.
    const played = Math.min(result.playedMs, elapsedMs) + MINIGAME_GRACE_MS;
    if (t.right + t.wrong > Math.ceil((played / 1000) * ARITHMETIC_SPRINT_MAX_ANSWERS_PER_SEC))
      problems.push('more answers than anyone gives in the time');
    return problems;
  },
  score: (result) => arithmeticSprintScore(arithmeticSprintTotals(result)),
  scoreUnit: 'points',
  maxElapsedMs: (mode) => arithmeticSprintMode(mode).clockMs + 3000,
});
