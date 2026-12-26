/**
 * The live quant round: a pad of format `quant` in which the AI interviewer asks a few questions
 * from the quant track one after another, out loud or in chat, under a clock. The questions come
 * from the quiz bank (`short` and `numeric` ones that have a hint ladder or follow-ups); the
 * candidate works on the pad's scratchpad (`YDOC.notes`) and the whiteboard.
 *
 * The round's state (`QuantRoundState`) is server-only and lives in `quant_rounds.state`. It holds
 * the question ids and the interviewer's verdicts, which the browser never sees while the pad is
 * active; what it does see is `QuantRoundView`, made by `publicRound`. Every change to the state
 * goes through `advanceRound`, one pure transition per step, shared by the API (which wraps it in
 * a compare-and-swap on `quant_rounds.version`), the interviewer's test harness and the browser
 * tests' mock API, so all three play the same round.
 *
 *   pending ──start──▶ asking(0) ──turn──▶ asking(0) ──close──▶ asking(1) … ──close──▶ finished
 *      └───────────────────────── end (the pad ended) ─────────────────────────────▶ finished
 *   finished: only `verdict` (the assessment judging a question closed without one)
 *
 * A slot may hold a market-making game instead of a bank question (`QuantRoundQuestion.game`,
 * quant-game.ts). While it is the current question the candidate posts quotes
 * (`quote`, raised by the API) and the interviewer's `turn` may trade against the live quote
 * and/or reveal the next component (`QuantGameMove`); every way the question closes (`close`,
 * `end`) settles the game, and a `close` may carry a last trade made before it settles. Its
 * hidden values stay in the state; the view carries `gameView`.
 *
 *   asking(i, game) ──quote──▶ live quote ──turn + trade──▶ no quote ──quote──▶ … ──close──▶ settled
 *                       └──turn + reveal (withdraws the quote)──┘
 *
 * The clock of an AI round can stand still (`pause` / `resume`, raised by the interviewer) while it
 * has no working key; see `QuantPause`. A pause ends by itself, so nothing has to be running for the
 * clock to go on.
 *
 * A round is driven one of two ways (`QuantRoundState.mode`, read with `quantMode`):
 *
 *  ai      (absent in every round stored before quant rooms) assembled up front and moved by the
 *          AI interviewer under the round's clock: everything above.
 *  hosted  a quant room's round: it starts empty and a person, the room's
 *          host, moves it with the host steps (`QuantHostStep`), with no clock, budget, nudge or
 *          timeout. Its questions are only the ones the host posed, in the order posed; the
 *          host's queue of questions to come (`queue`) is server-only and never part of them.
 *
 *   pending ──pose──▶ asking(0) ──hint / follow_up──▶ asking(0) ──host_close──▶ idle ──pose──▶ asking(1)
 *                        └─────────────── pose (closes the open one first) ──────────────▶ asking(1) …
 *   any phase ──end──▶ ended: only `host_verdict` on a question that has no verdict yet
 *
 * "idle" is phase `finished`: no question is open, and the host may pose another until the pad
 * ends. The AI's steps are refused on a hosted round and the host's on an AI round
 * (`wrong_mode`); `end` is valid on both.
 */
import { z } from 'zod';
import { Id, IsoDate, Slug } from './common';
import type { MessageIntent } from './pad';
import {
  createGameState,
  drawGame,
  formatQuote,
  gameReview,
  gameView,
  postQuote,
  type QuantGame,
  type QuantGameEntry,
  type QuantGameRefusal,
  QuantGameReview,
  QuantGameState,
  type QuantGameTrade,
  QuantGameView,
  revealNext,
  settleGame,
  tradeQuote,
} from './quant-game';
import { QuantPath, QuizDifficulty, type QuizTrack } from './quiz';

const QuantRoundMode = z.enum(['ai', 'hosted']);
type QuantRoundMode = z.infer<typeof QuantRoundMode>;

export const quantMode = (state: { mode?: QuantRoundMode | undefined }): QuantRoundMode =>
  state.mode ?? 'ai';

export const QuantSubject = z.enum(['quant', 'technical', 'mixed']);
export type QuantSubject = z.infer<typeof QuantSubject>;

export function quantSubject(homes: readonly QuizTrack[]): QuantSubject {
  const quant = homes.some((h) => h === 'quant');
  const fundamentals = homes.some((h) => h === 'fundamentals');
  return fundamentals ? (quant ? 'mixed' : 'technical') : 'quant';
}

export const roundSubject = (state: { subject?: QuantSubject | undefined }): QuantSubject =>
  state.subject ?? 'quant';

export const QUANT_SUBJECT_LABEL: Record<QuantSubject, string> = {
  quant: 'Quant round',
  technical: 'Technical questions',
  mixed: 'Questions round',
};

export const QuantQuestionType = z.enum(['single', 'multiple', 'output', 'short', 'numeric']);
export type QuantQuestionType = z.infer<typeof QuantQuestionType>;
export const QuantRoundDuration = z.union([z.literal(20), z.literal(30), z.literal(45)]);
export type QuantRoundDuration = z.infer<typeof QuantRoundDuration>;

export const quantQuestionCount = (durationMin: number) => Math.round(durationMin / 7.5);

const QUANT_WRAP_UP_SEC = 60;
/**
 * The smallest budget a question gets. A question is revealed only while at least this much of
 * the round is left, so no budget runs past the round's end; otherwise the round finishes.
 */
export const QUANT_BUDGET_MIN_SEC = 120;
const QUANT_BUDGET_MAX_FACTOR = 1.5;
const QUANT_GRACE_MAX_SEC = 90;

/**
 * How far ahead of the round's clock a close for time may be asked for. The round runs on the
 * database's clock and the interviewer decides on the API's, so a close it asks for as the time
 * runs out could otherwise be refused as `too_early` by a clock a moment behind its own.
 */
const QUANT_CLOCK_SKEW_MS = 5_000;

/** The most a round's clock stands still, in all, once its first question is on the screen. */
export const QUANT_PAUSE_MAX_MS = 10 * 60_000;

/**
 * The clock standing still from `at`. With a question open it goes on by itself at `until`, when the
 * round's allowance (`QUANT_PAUSE_MAX_MS`) is used up; before the first question there is nothing to
 * gain by waiting, so `until` is null and it stands until the round starts. The next step that moves
 * the round adds what passed to `pausedMs` and drops the pause.
 */
export const QuantPause = z.object({ at: IsoDate, until: IsoDate.nullable() });
export type QuantPause = z.infer<typeof QuantPause>;

/**
 * What the round's clocks read at `now`: they stand at `at` during a pause, and run behind by its
 * length after it. Judge a question's or the round's time only against this.
 */
export function roundNow(pause: QuantPause | null | undefined, now: number): number {
  if (!pause) return now;
  const at = Date.parse(pause.at);
  const until = pause.until === null ? now : Date.parse(pause.until);
  return now - Math.max(0, Math.min(now, until) - at);
}

export const isPaused = (pause: QuantPause | null | undefined, now: number): boolean =>
  Boolean(pause) && (pause?.until == null || now < Date.parse(pause.until));

/** When a round's time would be up had its clock never stood still (`pausedMs` comes on top). */
export const quantRoundEndsAt = (startedAt: Date | string, durationMin: number): Date =>
  new Date(new Date(startedAt).getTime() + durationMin * 60_000);

export const quantGraceSec = (budgetSec: number) =>
  Math.min(QUANT_GRACE_MAX_SEC, Math.floor(budgetSec / 4));

function quantBudgetSec(a: {
  durationMin: number;
  total: number;
  remaining: number;
  now: Date | number;
  roundEndsAt: Date | number;
}): { budgetSec: number; graceSec: number } {
  const base = (a.durationMin * 60) / Math.max(1, a.total);
  const hi = Math.max(QUANT_BUDGET_MIN_SEC, QUANT_BUDGET_MAX_FACTOR * base);
  const leftSec = (+a.roundEndsAt - +a.now) / 1000 - QUANT_WRAP_UP_SEC;
  const share = leftSec / Math.max(1, a.remaining);
  const budgetSec = Math.floor(Math.min(hi, Math.max(QUANT_BUDGET_MIN_SEC, share)));
  return { budgetSec, graceSec: quantGraceSec(budgetSec) };
}

export const QuantClosedBy = z.enum(['interviewer', 'timeout', 'round_time', 'ended']);
export type QuantClosedBy = z.infer<typeof QuantClosedBy>;

export const QuantPhase = z.enum(['pending', 'asking', 'finished']);
export type QuantPhase = z.infer<typeof QuantPhase>;

export const QuantQuestionView = z.object({
  index: z.int().min(0),
  topic: Slug,
  topicTitle: z.string(),
  difficulty: QuizDifficulty,
  prompt: z.string(),
  unit: z.string().nullable(),
  /** Moved on by the time its clock stood still, so that `now - posedAt` is the time used. */
  posedAt: IsoDate,
  budgetSec: z.int().nullable(),
  closedAt: IsoDate.nullable(),
  closedBy: QuantClosedBy.nullable(),
  /** Hints given so far, the interviewer's own included. Never their text. */
  hintsGiven: z.int().min(0),
  posedMessageId: Id.nullable(),
  /** The host's own question: it has no topic or difficulty to show. */
  own: z.boolean().default(false),
  game: QuantGameView.nullable().default(null),
  /**
   * The bank question's id, to link back to it. Null while the pad is active (it would lead to the
   * answer), for a room's candidate, and for a game, which is not in the bank.
   */
  bankId: Slug.nullable().default(null),
});
export type QuantQuestionView = z.infer<typeof QuantQuestionView>;

export const QuantRoundView = z.object({
  mode: QuantRoundMode.default('ai'),
  path: QuantPath.nullable(),
  subject: QuantSubject.default('quant'),
  /**
   * Questions in an AI round, posed or not. null in a hosted round: its questions are only those
   * posed so far and nobody (the candidate least of all) knows how many more will come, so a
   * hosted round shows "Question 3", never "3 of N".
   */
  total: z.int().min(0).nullable(),
  phase: QuantPhase,
  questions: z.array(QuantQuestionView),
  pause: QuantPause.nullable().default(null),
  /** How long the clock stood still before now: the round's end moved by this. */
  pausedMs: z.number().min(0).default(0),
  version: z.int().min(0),
});
export type QuantRoundView = z.infer<typeof QuantRoundView>;

/** The interviewer's judgement of one answer. SERVER-ONLY until the pad ends. */
export const QuantVerdict = z.object({
  score: z.number().min(0).max(1),
  summary: z.string(),
});
export type QuantVerdict = z.infer<typeof QuantVerdict>;

/**
 * A question a quant room's host wrote: not in the bank, and never added to it. `answer` is their
 * private note of the answer: HOST-ONLY, before and after the end.
 */
export const QuantOwnQuestion = z.object({ answer: z.string().nullable() });
export type QuantOwnQuestion = z.infer<typeof QuantOwnQuestion>;

/**
 * One question of a round. SERVER-ONLY (`quant_rounds.state`): the id and the verdict never reach
 * the browser while the pad is active, and nothing about a question does until it is posed.
 */
export const QuantRoundQuestion = z.object({
  questionId: Slug,
  topic: Slug,
  difficulty: QuizDifficulty,
  type: QuantQuestionType.optional(),
  topicTitle: z.string().optional(),
  prompt: z.string(),
  unit: z.string().nullable(),
  hintsAvailable: z.int().min(0),
  posedAt: IsoDate.nullable(),
  posedMessageId: Id.nullable(),
  budgetSec: z.int().nullable(),
  nudgedAt: IsoDate.nullable(),
  hintRungs: z.array(z.int().min(0)),
  followUpAsked: z.boolean(),
  closedAt: IsoDate.nullable(),
  closedBy: QuantClosedBy.nullable(),
  /** How long its clock stood still. `posedAt` stays the real time, which cuts the transcript. */
  pausedMs: z.number().min(0).optional(),
  /**
   * null until judged; a question closed for time or by the pad's end may be judged later. In a
   * hosted round, the host's own verdict (the AI never gives one there).
   */
  verdict: QuantVerdict.nullable(),
  /**
   * A market-making game in this slot (`questionId` is then the game's id, `prompt` its prompt).
   * Absent for a bank question, and in every round stored before games existed: readers treat
   * absent and null alike (`q.game ?? null`).
   */
  game: QuantGameState.nullable().optional(),
  /** Set for the host's own question (`questionId` is then made up, `topic` and `difficulty` too). */
  own: QuantOwnQuestion.optional(),
});
export type QuantRoundQuestion = z.infer<typeof QuantRoundQuestion>;

export const QUANT_QUEUE_MAX = 50;
export const QUANT_HOSTED_QUESTIONS_MAX = 60;
export const QUANT_HOSTED_HINTS_MAX = 20;

/** `quant_rounds.state`. SERVER-ONLY; the browser gets `publicRound(state, version)`. */
export const QuantRoundState = z.object({
  mode: QuantRoundMode.optional(),
  path: QuantPath.nullable(),
  subject: QuantSubject.optional(),
  durationMin: z.int().min(0),
  questions: z.array(QuantRoundQuestion),
  current: z.int().min(-1),
  /**
   * A hosted round only: the bank question ids the host has lined up, in order, none of them
   * posed (posing a question takes it out). Host-only: no view a candidate gets says anything
   * about it.
   */
  queue: z.array(Slug).optional(),
  ended: z.boolean().optional(),
  pause: QuantPause.nullable().optional(),
  pausedMs: z.number().min(0).optional(),
  /** The part of `pausedMs` that counts against `QUANT_PAUSE_MAX_MS`. */
  pauseUsedMs: z.number().min(0).optional(),
});
export type QuantRoundState = z.infer<typeof QuantRoundState>;

export type QuantPick = Pick<
  QuantRoundQuestion,
  'questionId' | 'topic' | 'difficulty' | 'prompt' | 'unit' | 'hintsAvailable'
> & {
  topicTitle: string;
  game?: QuantGameState;
  type?: QuantQuestionType;
  own?: QuantOwnQuestion;
};

export function quantGamePick(game: QuantGame, topicTitle: string, rand: () => number): QuantPick {
  return {
    questionId: game.id,
    topic: game.topic,
    topicTitle,
    difficulty: game.difficulty,
    prompt: game.prompt,
    unit: null,
    hintsAvailable: game.hints.length,
    game: createGameState(game, drawGame(game, rand)),
  };
}

/**
 * A pending round over the assembled questions, in the order they will be asked. `path` is null
 * for a round assembled from chosen topics; a `subject` other than `quant` is stored (a quant
 * round's state stays exactly as it was before subjects existed).
 */
export const createQuantRound = (
  path: QuantPath | null,
  durationMin: number,
  picks: readonly QuantPick[],
  subject: QuantSubject = 'quant',
): QuantRoundState => ({
  path,
  ...(subject === 'quant' ? {} : { subject }),
  durationMin,
  current: -1,
  questions: picks.map((p) => ({
    questionId: p.questionId,
    topic: p.topic,
    topicTitle: p.topicTitle,
    difficulty: p.difficulty,
    prompt: p.prompt,
    unit: p.unit,
    hintsAvailable: p.hintsAvailable,
    posedAt: null,
    posedMessageId: null,
    budgetSec: null,
    nudgedAt: null,
    hintRungs: [],
    followUpAsked: false,
    closedAt: null,
    closedBy: null,
    verdict: null,
    // A bank question's slot stays exactly as before games existed.
    ...(p.game ? { game: p.game } : {}),
  })),
});

export const createHostedRound = (queue: readonly string[] = []): QuantRoundState => ({
  mode: 'hosted',
  path: null,
  durationMin: 0,
  current: -1,
  questions: [],
  queue: [...queue],
});

export const quantPhase = (state: Pick<QuantRoundState, 'current' | 'questions'>): QuantPhase =>
  state.current < 0 ? 'pending' : state.current >= state.questions.length ? 'finished' : 'asking';

/**
 * The browser's view of a round: the posed questions only, field by field, so nothing the view
 * does not name (subtopics, verdicts, hint rungs, nudges, the prompts still to come) can reach it.
 * How a question closed is named: it happened in front of everyone. `bankIds` adds the question ids:
 * only for someone who may read the report of a pad that has ended.
 */
export function publicRound(
  state: QuantRoundState,
  version: number,
  { bankIds = false }: { bankIds?: boolean } = {},
): QuantRoundView {
  const hosted = quantMode(state) === 'hosted';
  const questions: QuantQuestionView[] = [];
  state.questions.forEach((q, index) => {
    if (q.posedAt === null) return;
    questions.push({
      index,
      topic: q.topic,
      topicTitle: q.topicTitle ?? q.topic,
      difficulty: q.difficulty,
      prompt: q.prompt,
      unit: q.unit,
      posedAt: q.pausedMs ? new Date(Date.parse(q.posedAt) + q.pausedMs).toISOString() : q.posedAt,
      budgetSec: hosted ? null : (q.budgetSec ?? 0),
      closedAt: q.closedAt,
      closedBy: q.closedBy,
      hintsGiven: q.hintRungs.length,
      posedMessageId: q.posedMessageId,
      own: Boolean(q.own),
      game: q.game ? gameView(q.game) : null,
      bankId: bankIds && !q.game && !q.own ? q.questionId : null,
    });
  });
  // Field by field: a hosted round's queue is never named here.
  return {
    mode: hosted ? 'hosted' : 'ai',
    path: state.path,
    subject: roundSubject(state),
    total: hosted ? null : state.questions.length,
    phase: quantPhase(state),
    questions,
    pause: state.pause ? { at: state.pause.at, until: state.pause.until } : null,
    pausedMs: state.pausedMs ?? 0,
    version,
  };
}

/**
 *  answered     the interviewer closed it (in a hosted round: the host did, or posed the next one)
 *  timed_out    closed when its budget and grace ran out
 *  unfinished   open when the round's clock ran out or the pad was ended
 *  not_reached  never posed (an AI round only: a hosted round holds only posed questions)
 */
export const QuantQuestionStatus = z.enum(['answered', 'timed_out', 'unfinished', 'not_reached']);
export type QuantQuestionStatus = z.infer<typeof QuantQuestionStatus>;

export function quantQuestionStatus(
  q: Pick<QuantRoundQuestion, 'posedAt' | 'closedBy'>,
): QuantQuestionStatus {
  if (q.posedAt === null) return 'not_reached';
  if (q.closedBy === 'interviewer') return 'answered';
  if (q.closedBy === 'timeout') return 'timed_out';
  return 'unfinished';
}

export function quantTimeSec(
  q: Pick<QuantRoundQuestion, 'posedAt' | 'closedAt' | 'pausedMs'>,
): number | null {
  if (q.posedAt === null || q.closedAt === null) return null;
  const ms = Date.parse(q.closedAt) - Date.parse(q.posedAt) - (q.pausedMs ?? 0);
  return Math.max(0, Math.round(ms / 1000));
}

/**
 * One question in a quant pad's report (`Report.quant`), only after the pad ended. Built when the
 * report is read, from the round's state and the bank question. The hints' and follow-ups' text
 * never leaves the server: the report has their counts, and the hints actually given are in the
 * transcript in the interviewer's words.
 */
export const QuantQuestionReview = z.object({
  index: z.int().min(0),
  questionId: Slug,
  topic: Slug,
  topicTitle: z.string(),
  subtopic: z.string(),
  difficulty: QuizDifficulty,
  type: z.enum(['single', 'multiple', 'output', 'short', 'numeric', 'game']),
  /** The host's own question; `solution` is their private answer, '' without one. */
  own: z.boolean().default(false),
  prompt: z.string(),
  unit: z.string().nullable(),
  solution: z.string(),
  keyPoints: z.array(z.string()),
  explanation: z.string(),
  status: QuantQuestionStatus,
  verdict: QuantVerdict.nullable(),
  hintsGiven: z.int().min(0),
  hintsAvailable: z.int().min(0),
  hintRungs: z.array(z.int().min(0)).default([]),
  followUpAsked: z.boolean().default(false),
  /** The real times, to find what was said about it in the transcript. */
  posedAt: IsoDate.nullable().default(null),
  closedAt: IsoDate.nullable().default(null),
  timeSec: z.int().nullable(),
  /** null for a question never posed, and for every question of a hosted round. */
  budgetSec: z.int().nullable(),
  /**
   * A posed game's analysis (`quantGameReview`); null for a bank question and a game never
   * posed (and absent from reports built before games, hence the default).
   */
  game: QuantGameReview.nullable().default(null),
});
export type QuantQuestionReview = z.infer<typeof QuantQuestionReview>;

export const quantGameReview = (
  q: Pick<QuantRoundQuestion, 'posedAt' | 'game'>,
): QuantGameReview | null => (q.game && q.posedAt !== null ? gameReview(q.game) : null);

export const QuantReport = z.object({
  mode: QuantRoundMode.default('ai'),
  path: QuantPath.nullable(),
  subject: QuantSubject.default('quant'),
  questions: z.array(QuantQuestionReview),
});
export type QuantReport = z.infer<typeof QuantReport>;

/**
 * The open question's clock. `posedAt` and `roundEndsAt` are moved on by the pauses that are over;
 * the one in `pause` is not, so read the time through `roundNow(pause, now)`.
 */
export interface QuantClock {
  index: number;
  posedAt: number;
  /** What `posedAt` was moved by. */
  pausedMs?: number;
  pause?: QuantPause | null;
  budgetMs: number;
  graceMs: number;
  nudged: boolean;
  roundEndsAt: number;
}

/** `roundEndsAt` is `quantRoundEndsAt`; the state's own pauses are added here. */
export function quantClock(state: QuantRoundState, roundEndsAt: Date | number): QuantClock | null {
  if (quantMode(state) === 'hosted' || quantPhase(state) !== 'asking') return null;
  const q = state.questions[state.current];
  if (!q || q.posedAt === null) return null;
  const budgetSec = q.budgetSec ?? 0;
  const pausedMs = q.pausedMs ?? 0;
  return {
    index: state.current,
    posedAt: Date.parse(q.posedAt) + pausedMs,
    pausedMs,
    pause: state.pause ?? null,
    budgetMs: budgetSec * 1000,
    graceMs: quantGraceSec(budgetSec) * 1000,
    nudged: q.nudgedAt !== null,
    roundEndsAt: +roundEndsAt + (state.pausedMs ?? 0),
  };
}

/**
 * What the interviewer asks the round to do (`InterviewerDeps.applyQuantStep`). Every step names
 * the round's `version` it was decided on; a step on an older version is refused as `stale` and
 * its message dropped. `say` is the interviewer's message, posted before anything the step
 * reveals (null: say nothing). `note` is a private note to itself. `messageId` (optional) is the id
 * the message was streamed under (`message.delta`), which the posted message then takes.
 *
 *  start    the round begins: the first question is revealed (only while pending)
 *  turn     the conversation goes on with the current question: `stay`, a `hint` (with the rung
 *           given: the next authored one, or 0 for its own words) or the one `follow_up`;
 *           `nudge` marks the message that says the budget is up (once per question). On a game
 *           it may also make a `game` move: a trade against the live quote, a reveal, or both
 *           (the trade first); the whole step is refused when any part of it is.
 *  close    the current question is done; the next is revealed, or the round finishes when none
 *           is left, the round's clock has run out, or too little of it is left for another
 *           (`QUANT_BUDGET_MIN_SEC`). `timeout` needs the question's budget to be up and
 *           `round_time` the round's clock. On a game it may carry a last `game` move (a trade
 *           against the live quote, as on a turn), made before the game settles, so "I lift you
 *           for five; that's the game" is one step; the whole step is refused when the move is.
 *  verdict  the judgement of a question closed without one (any phase, the round finished included)
 *  pause    the clock stands still (`QuantPause`), for what is left of the round's allowance once a
 *           question is open; says nothing. The interviewer raises it when the provider rejected the
 *           key, and before the first question also when there is none.
 *  resume   the clock goes on. Any other step here but `verdict` ends a pause as well.
 *
 * `pause` and `resume` name no version, like `end`.
 */
export type QuantStep =
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'start'; version: number; say: string | null; note?: string; messageId?: string }
  | {
      type: 'turn';
      version: number;
      index: number;
      kind: 'chat' | 'proactive';
      say: string | null;
      action: 'stay' | 'hint' | 'follow_up';
      /** `hint` only (ignored otherwise): the authored rung, 1-based, or 0. */
      hintRung?: number;
      nudge?: boolean;
      note?: string;
      /** A game only (`not_game` otherwise). */
      game?: QuantGameMove;
      messageId?: string;
    }
  | {
      type: 'close';
      version: number;
      index: number;
      kind: 'chat' | 'proactive';
      say: string | null;
      by: 'interviewer' | 'timeout' | 'round_time';
      verdict: QuantVerdict | null;
      note?: string;
      /** A game only (`not_game` otherwise): a last move, made before the game settles. */
      game?: QuantGameMove;
      messageId?: string;
    }
  | { type: 'verdict'; version: number; index: number; verdict: QuantVerdict };

/**
 * The pad ended (or is being deleted): the open question is closed as `ended`, the rest are never
 * posed. Raised by the API only, so it is not a `QuantStep`, and it is valid on any version (the
 * caller's compare-and-swap still guards the write). Refused as `ended` when already finished.
 */
type QuantEndStep = { type: 'end' };

export interface QuantGameMove {
  trade?: QuantGameTrade;
  reveal?: boolean;
}

/**
 * The candidate posted a market on question `index` (`PostQuantQuoteRequest`). Raised by the API
 * only, so it is not a `QuantStep`, and like `end` it is valid on any version (the caller's
 * compare-and-swap guards the write). Valid only while `index` is the current question and a
 * game: it replaces the live quote, and its effects post `formatQuote(quote)` as the candidate's
 * message.
 */
export type QuantQuoteStep = {
  type: 'quote';
  index: number;
  bid: number;
  ask: number;
  size: number;
};

/**
 * What a quant room's host does to its round (`apps/api/src/quant/room.ts`, from the host's
 * routes). Raised by the API only; like `end` and `quote` they name no version (the caller's
 * compare-and-swap guards the write, and decides the step again when it loses). Each is refused
 * on an AI round (`wrong_mode`) and, once the pad ended, all but `host_verdict` (`ended`).
 *
 *  pose          poses `pick` (`hostedPick` of a bank question, or `ownPick`): appended to the round's
 *                questions and made the current one, with the posing message (`reveal`). An open
 *                question is closed first (by `interviewer`, without a verdict) in the same step.
 *                The pick leaves the queue. A question already posed in this round is refused.
 *  host_hint     the host gave a hint on the open question `index`: `rung` is the next authored
 *                rung (1-based) or 0 for one in their own words. Bookkeeping only: the host says
 *                the hint themselves.
 *  host_undo_hint  takes back the last hint recorded on the open question. `given` is how many the
 *                host saw, so a second tap or a second desk cannot take back another (`stale`).
 *  host_follow_up  the host asked the open question's follow-up (once per question); `asked` false
 *                takes it back.
 *  host_close    closes the open question `index` (by `interviewer`), with the host's verdict or
 *                none; no question is open afterwards (phase `finished`) until the next `pose`.
 *  host_verdict  sets or replaces the host's verdict on closed question `index`; once the pad has
 *                ended only on a question that has none yet (`has_verdict`).
 *  queue         replaces the host's queue: question ids in order, none posed, none twice, at most
 *                `QUANT_QUEUE_MAX` (the caller checks each is an active bank question). `was` is
 *                the queue it was made from: any other now, and it is refused as `stale`.
 */
export type QuantHostStep =
  | { type: 'pose'; pick: QuantPick }
  | { type: 'host_hint'; index: number; rung: number }
  | { type: 'host_undo_hint'; index: number; given: number }
  | { type: 'host_follow_up'; index: number; asked?: boolean }
  | { type: 'host_close'; index: number; verdict: QuantVerdict | null }
  | { type: 'host_verdict'; index: number; verdict: QuantVerdict }
  | { type: 'queue'; questionIds: readonly string[]; was?: readonly string[] };

const HOST_STEPS: ReadonlySet<string> = new Set([
  'pose',
  'host_hint',
  'host_undo_hint',
  'host_follow_up',
  'host_close',
  'host_verdict',
  'queue',
] satisfies QuantHostStep['type'][]);

export const isHostStep = (step: { type: string }): step is QuantHostStep =>
  HOST_STEPS.has(step.type);

export type QuantRoundStep = QuantStep | QuantEndStep | QuantQuoteStep | QuantHostStep;

/**
 * Why a step was refused. Nothing changes and no message is posted.
 *
 *  stale           decided on an older version of the round
 *  ended           the round has finished (only `verdict` is accepted then)
 *  wrong_phase     `start` when not pending; `turn` / `close` / `quote` while pending
 *  wrong_index     not the current question (`turn`, `close`, `quote`) or no such question (`verdict`)
 *  hint_rung       a missing, skipped, repeated or non-existent authored rung
 *  follow_up_used  the question's one follow-up was already asked
 *  nudged          the question was already nudged
 *  too_early       `close` for `timeout` before the budget is up, or `round_time` before the clock
 *                  (by more than `QUANT_CLOCK_SKEW_MS`)
 *  not_closed      `verdict` for a question that is open or was never posed
 *  has_verdict     `verdict` for a question that already has one
 *  paused          `pause` while the clock already stands still
 *  not_paused      `resume` of a round without a pause
 *  pause_used      `pause` with nothing left of `QUANT_PAUSE_MAX_MS`
 *  invalid         a verdict outside 0..1, a rung that is not a whole number, or a trade's side
 *                  that is neither `buy` nor `sell`
 *  not_game        a `quote`, or a `turn` or `close` with a game move, on a question that is not a game
 *  …               and the game's own (`QuantGameRefusal`): `bad_quote`, `quote_limit`,
 *                  `no_quote`, `bad_quantity`, `nothing_to_reveal`, `game_settled`
 *
 * A hosted round's (`QuantHostStep`) besides `ended`, `wrong_index`, `hint_rung`,
 * `follow_up_used`, `not_closed`, `has_verdict` and `invalid` as above:
 *  wrong_mode      an AI step on a hosted round, or a host step on an AI round
 *  already_posed   `pose` of a question this round already posed, or one in a `queue`
 *  not_open        `host_hint`, `host_undo_hint`, `host_follow_up` or `host_close` while no question is open
 *  hint_limit      `QUANT_HOSTED_HINTS_MAX` hints are already recorded on the question
 *  question_limit  `QUANT_HOSTED_QUESTIONS_MAX` questions were already posed
 *  queue_limit     a `queue` longer than `QUANT_QUEUE_MAX`
 */
export type QuantRefusal =
  | 'stale'
  | 'ended'
  | 'wrong_phase'
  | 'wrong_index'
  | 'hint_rung'
  | 'follow_up_used'
  | 'nudged'
  | 'too_early'
  | 'not_closed'
  | 'has_verdict'
  | 'paused'
  | 'not_paused'
  | 'pause_used'
  | 'invalid'
  | 'not_game'
  | 'wrong_mode'
  | 'already_posed'
  | 'not_open'
  | 'hint_limit'
  | 'question_limit'
  | 'queue_limit'
  | QuantGameRefusal;

export type QuantStepResult =
  | { ok: true; version: number; phase: QuantPhase; clock: QuantClock | null }
  | { ok: false; reason: QuantRefusal };

/** What the caller of `advanceRound` must do, in this order, in the same transaction as the write. */
export interface QuantEffects {
  say: {
    text: string;
    kind: 'chat' | 'proactive';
    intent: MessageIntent;
    messageId?: string;
  } | null;
  reveal: { index: number; total: number | null; messageId: string; text: string } | null;
  note: string | null;
  finished: boolean;
  quote: { index: number; text: string } | null;
  game: { index: number; entries: QuantGameEntry[] } | null;
}

export type QuantAdvance =
  | { ok: true; state: QuantRoundState; version: number; effects: QuantEffects }
  | { ok: false; reason: QuantRefusal };

interface QuantAdvanceEnv {
  version: number;
  now: Date;
  /** `quantRoundEndsAt`; the state's own pauses are added here. */
  roundEndsAt: Date;
  newId: () => string;
}

function sayIntent(step: QuantStep, finishes: boolean): MessageIntent {
  switch (step.type) {
    case 'start':
      return 'greeting';
    case 'turn':
      if (step.action === 'hint') return 'hint';
      if (step.action === 'follow_up') return 'probe';
      if (step.nudge) return 'time_check';
      return step.kind === 'chat' ? 'answer' : 'nudge';
    case 'close':
      return finishes || step.by === 'round_time' ? 'wrap_up' : 'feedback';
    default:
      return 'feedback';
  }
}

const refuse = (reason: QuantRefusal): QuantAdvance => ({ ok: false, reason });

/**
 * One transition of the round (the module comment draws them). Pure: the input state is never
 * modified. Every illegal or repeated step is a refusal (`QuantRefusal`), never a throw.
 *
 * A reveal (by `start` or `close`) poses the next question with `posedAt = now` and its budget
 * from `quantBudgetSec`; when less than `QUANT_BUDGET_MIN_SEC` of the round is left, or no
 * question is left, the round finishes instead. Closing a question that holds a game settles it
 * (`settleGame`) first.
 */
export function advanceRound(
  state: QuantRoundState,
  step: QuantRoundStep,
  env: QuantAdvanceEnv,
): QuantAdvance {
  const hosted = quantMode(state) === 'hosted';
  if (isHostStep(step)) return hosted ? advanceHosted(state, step, env) : refuse('wrong_mode');
  if (hosted) return step.type === 'end' ? advanceHosted(state, step, env) : refuse('wrong_mode');

  const phase = quantPhase(state);
  if (phase === 'finished' && step.type !== 'verdict') return refuse('ended');
  if ('version' in step && step.version !== env.version) return refuse('stale');

  const nowIso = env.now.toISOString();
  const questions = state.questions.map((q) => ({ ...q, hintRungs: [...q.hintRungs] }));
  const next: QuantRoundState = { ...state, questions };
  const effects: QuantEffects = {
    say: null,
    reveal: null,
    note: null,
    finished: false,
    quote: null,
    game: null,
  };
  const entries: QuantGameEntry[] = [];
  // A quote and a late verdict leave the clock alone; every other step ends a pause.
  if (state.pause && step.type !== 'quote' && step.type !== 'verdict') {
    const ms = env.now.getTime() - roundNow(state.pause, env.now.getTime());
    const open = phase === 'asking' ? questions[state.current] : undefined;
    next.pausedMs = (state.pausedMs ?? 0) + ms;
    if (open) {
      open.pausedMs = (open.pausedMs ?? 0) + ms;
      next.pauseUsedMs = (state.pauseUsedMs ?? 0) + ms;
    }
    next.pause = null;
  }
  const roundEndsMs = env.roundEndsAt.getTime() + (next.pausedMs ?? 0);
  const settle = (q: QuantRoundQuestion | undefined) => {
    if (!q?.game || q.game.settlement) return;
    const out = settleGame(q.game, env.now);
    if (!out.ok) return;
    q.game = out.state;
    entries.push(out.entry);
  };

  const play = (q: QuantRoundQuestion, move: QuantGameMove | undefined): QuantRefusal | null => {
    if (!move || (!move.trade && !move.reveal)) return null;
    if (!q.game) return 'not_game';
    let game = q.game;
    if (move.trade) {
      const out = tradeQuote(game, move.trade, env.now);
      if (!out.ok) return out.reason;
      game = out.state;
      entries.push(out.entry);
    }
    if (move.reveal) {
      const out = revealNext(game, env.now);
      if (!out.ok) return out.reason;
      game = out.state;
      entries.push(out.entry);
    }
    q.game = game;
    return null;
  };

  /** Poses question `index`, or finishes the round when it cannot. */
  const reveal = (index: number) => {
    const q = questions[index];
    const leftMs = roundEndsMs - env.now.getTime();
    if (!q || leftMs < QUANT_BUDGET_MIN_SEC * 1000) {
      next.current = questions.length;
      effects.finished = true;
      return;
    }
    const { budgetSec } = quantBudgetSec({
      durationMin: state.durationMin,
      total: questions.length,
      remaining: questions.length - index,
      now: env.now,
      roundEndsAt: roundEndsMs,
    });
    const messageId = env.newId();
    q.posedAt = nowIso;
    q.posedMessageId = messageId;
    q.budgetSec = budgetSec;
    next.current = index;
    effects.reveal = { index, total: questions.length, messageId, text: q.prompt };
  };

  switch (step.type) {
    case 'end': {
      const open = phase === 'asking' ? questions[state.current] : undefined;
      if (open) {
        open.closedAt = nowIso;
        open.closedBy = 'ended';
        settle(open);
      }
      next.current = questions.length;
      effects.finished = true;
      break;
    }

    case 'pause': {
      if (isPaused(state.pause, env.now.getTime())) return refuse('paused');
      const left = QUANT_PAUSE_MAX_MS - (next.pauseUsedMs ?? 0);
      if (phase === 'asking' && left <= 0) return refuse('pause_used');
      next.pause = {
        at: nowIso,
        until: phase === 'asking' ? new Date(env.now.getTime() + left).toISOString() : null,
      };
      break;
    }

    case 'resume': {
      if (!state.pause) return refuse('not_paused');
      break;
    }

    case 'start': {
      if (phase !== 'pending') return refuse('wrong_phase');
      reveal(0);
      break;
    }

    case 'turn': {
      if (phase !== 'asking') return refuse('wrong_phase');
      if (step.index !== state.current) return refuse('wrong_index');
      const q = questions[state.current];
      if (!q) return refuse('wrong_index');
      if (step.action === 'hint') {
        const rung = step.hintRung;
        if (rung === undefined) return refuse('hint_rung');
        if (!Number.isInteger(rung) || rung < 0) return refuse('invalid');
        if (rung > 0) {
          const given = q.hintRungs.filter((r) => r > 0).length;
          if (rung !== given + 1 || rung > q.hintsAvailable) return refuse('hint_rung');
        }
        q.hintRungs.push(rung);
      } else if (step.action === 'follow_up') {
        if (q.followUpAsked) return refuse('follow_up_used');
        q.followUpAsked = true;
      }
      if (step.nudge) {
        if (q.nudgedAt !== null) return refuse('nudged');
        q.nudgedAt = nowIso;
      }
      const refused = play(q, step.game);
      if (refused) return refuse(refused);
      break;
    }

    case 'quote': {
      if (phase !== 'asking') return refuse('wrong_phase');
      if (step.index !== state.current) return refuse('wrong_index');
      const q = questions[state.current];
      if (!q) return refuse('wrong_index');
      if (!q.game) return refuse('not_game');
      const quote = { bid: step.bid, ask: step.ask, size: step.size };
      const out = postQuote(q.game, quote, env.now);
      if (!out.ok) return refuse(out.reason);
      q.game = out.state;
      entries.push(out.entry);
      effects.quote = { index: state.current, text: formatQuote(out.state.quote ?? quote) };
      break;
    }

    case 'close': {
      if (phase !== 'asking') return refuse('wrong_phase');
      if (step.index !== state.current) return refuse('wrong_index');
      const q = questions[state.current];
      if (!q || q.posedAt === null) return refuse('wrong_index');
      if (step.verdict !== null && !QuantVerdict.safeParse(step.verdict).success) {
        return refuse('invalid');
      }
      const now = env.now.getTime() + QUANT_CLOCK_SKEW_MS;
      const budgetEndsMs = Date.parse(q.posedAt) + (q.pausedMs ?? 0) + (q.budgetSec ?? 0) * 1000;
      if (step.by === 'timeout' && now < budgetEndsMs) return refuse('too_early');
      if (step.by === 'round_time' && now < roundEndsMs) return refuse('too_early');
      const refused = play(q, step.game);
      if (refused) return refuse(refused);
      q.closedAt = nowIso;
      q.closedBy = step.by;
      q.verdict = step.verdict && { score: step.verdict.score, summary: step.verdict.summary };
      settle(q);
      if (step.by === 'round_time') {
        next.current = questions.length;
        effects.finished = true;
      } else {
        reveal(state.current + 1);
      }
      break;
    }

    case 'verdict': {
      const q = Number.isInteger(step.index) ? questions[step.index] : undefined;
      if (!q) return refuse('wrong_index');
      if (q.posedAt === null || q.closedAt === null) return refuse('not_closed');
      if (q.verdict !== null) return refuse('has_verdict');
      if (!QuantVerdict.safeParse(step.verdict).success) return refuse('invalid');
      q.verdict = { score: step.verdict.score, summary: step.verdict.summary };
      break;
    }
  }

  if (entries.length > 0) effects.game = { index: state.current, entries };
  if ('say' in step) {
    if (step.say !== null && step.say.trim() !== '') {
      effects.say = {
        text: step.say,
        kind: step.type === 'start' ? 'proactive' : step.kind,
        intent: sayIntent(step, effects.finished),
        ...(step.messageId ? { messageId: step.messageId } : {}),
      };
    }
    if (step.note) effects.note = step.note;
  }
  return { ok: true, state: next, version: env.version + 1, effects };
}

const verdictOf = (v: QuantVerdict): QuantVerdict => ({ score: v.score, summary: v.summary });

const pickIsValid = (p: QuantPick): boolean =>
  Slug.safeParse(p.questionId).success &&
  Slug.safeParse(p.topic).success &&
  QuizDifficulty.safeParse(p.difficulty).success &&
  typeof p.prompt === 'string' &&
  p.prompt.trim() !== '' &&
  Number.isInteger(p.hintsAvailable) &&
  p.hintsAvailable >= 0 &&
  (p.own === undefined || QuantOwnQuestion.safeParse(p.own).success) &&
  (p.type === undefined || QuantQuestionType.safeParse(p.type).success) &&
  !p.game;

function advanceHosted(
  state: QuantRoundState,
  step: QuantHostStep | QuantEndStep,
  env: QuantAdvanceEnv,
): QuantAdvance {
  if (state.ended && step.type !== 'host_verdict') return refuse('ended');
  const nowIso = env.now.toISOString();
  const questions = state.questions.map((q) => ({ ...q, hintRungs: [...q.hintRungs] }));
  const next: QuantRoundState = { ...state, questions, queue: [...(state.queue ?? [])] };
  const effects: QuantEffects = {
    say: null,
    reveal: null,
    note: null,
    finished: false,
    quote: null,
    game: null,
  };
  const phase = quantPhase(state);
  const open = phase === 'asking' ? questions[state.current] : undefined;
  const closeOpen = (by: QuantClosedBy, verdict: QuantVerdict | null = null) => {
    if (open) {
      open.closedAt = nowIso;
      open.closedBy = by;
      if (verdict) open.verdict = verdictOf(verdict);
    }
    next.current = questions.length;
  };
  /** Why the open question cannot be `index`, or null when it is. */
  const notOpen = (index: number): QuantRefusal | null =>
    !open ? 'not_open' : index !== state.current ? 'wrong_index' : null;

  switch (step.type) {
    case 'end': {
      closeOpen('ended');
      next.ended = true;
      effects.finished = true;
      break;
    }

    case 'pose': {
      const p = step.pick;
      if (!pickIsValid(p)) return refuse('invalid');
      if (questions.some((q) => q.questionId === p.questionId)) return refuse('already_posed');
      if (questions.length >= QUANT_HOSTED_QUESTIONS_MAX) return refuse('question_limit');
      closeOpen('interviewer');
      const index = questions.length;
      const messageId = env.newId();
      questions.push({
        questionId: p.questionId,
        topic: p.topic,
        difficulty: p.difficulty,
        ...(p.type ? { type: p.type } : {}),
        ...(p.own ? { own: { answer: p.own.answer } } : {}),
        topicTitle: p.topicTitle,
        prompt: p.prompt,
        unit: p.unit,
        hintsAvailable: p.hintsAvailable,
        posedAt: nowIso,
        posedMessageId: messageId,
        budgetSec: null,
        nudgedAt: null,
        hintRungs: [],
        followUpAsked: false,
        closedAt: null,
        closedBy: null,
        verdict: null,
      });
      next.current = index;
      next.queue = (next.queue ?? []).filter((id) => id !== p.questionId);
      effects.reveal = { index, total: null, messageId, text: p.prompt };
      break;
    }

    case 'host_hint': {
      const refused = notOpen(step.index);
      if (refused || !open) return refuse(refused ?? 'not_open');
      const rung = step.rung;
      if (!Number.isInteger(rung) || rung < 0) return refuse('invalid');
      if (open.hintRungs.length >= QUANT_HOSTED_HINTS_MAX) return refuse('hint_limit');
      if (rung > 0) {
        const given = open.hintRungs.filter((r) => r > 0).length;
        if (rung !== given + 1 || rung > open.hintsAvailable) return refuse('hint_rung');
      }
      open.hintRungs.push(rung);
      break;
    }

    case 'host_undo_hint': {
      const refused = notOpen(step.index);
      if (refused || !open) return refuse(refused ?? 'not_open');
      if (step.given < 1 || open.hintRungs.length !== step.given) return refuse('stale');
      open.hintRungs.pop();
      break;
    }

    case 'host_follow_up': {
      const refused = notOpen(step.index);
      if (refused || !open) return refuse(refused ?? 'not_open');
      const asked = step.asked ?? true;
      if (open.followUpAsked === asked) return refuse(asked ? 'follow_up_used' : 'stale');
      open.followUpAsked = asked;
      break;
    }

    case 'host_close': {
      const refused = notOpen(step.index);
      if (refused) return refuse(refused);
      if (step.verdict !== null && !QuantVerdict.safeParse(step.verdict).success)
        return refuse('invalid');
      closeOpen('interviewer', step.verdict);
      break;
    }

    case 'host_verdict': {
      const q = Number.isInteger(step.index) ? questions[step.index] : undefined;
      if (!q) return refuse('wrong_index');
      if (q.posedAt === null || q.closedAt === null) return refuse('not_closed');
      if (state.ended && q.verdict !== null) return refuse('has_verdict');
      if (!QuantVerdict.safeParse(step.verdict).success) return refuse('invalid');
      q.verdict = verdictOf(step.verdict);
      break;
    }

    case 'queue': {
      const ids = [...step.questionIds];
      if (step.was && step.was.join() !== (state.queue ?? []).join()) return refuse('stale');
      if (!ids.every((id) => Slug.safeParse(id).success)) return refuse('invalid');
      if (new Set(ids).size !== ids.length) return refuse('invalid');
      if (ids.length > QUANT_QUEUE_MAX) return refuse('queue_limit');
      const posed = new Set(questions.map((q) => q.questionId));
      if (ids.some((id) => posed.has(id))) return refuse('already_posed');
      next.queue = ids;
      break;
    }
  }
  return { ok: true, state: next, version: env.version + 1, effects };
}
