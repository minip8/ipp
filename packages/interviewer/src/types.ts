/**
 * Boundary between apps/api and packages/interviewer. The API owns I/O (database, sockets, the
 * live editor document); this package owns the decision of when to speak and what to say.
 * The interviewer never executes code: it sees the source text, run results and the transcript.
 */
import type {
  AiKeyProblem,
  AiModelChoice,
  AiProvider,
  DiscussionTurn,
  Language,
  Message,
  MessageIntent,
  Pad,
  ProblemContent,
  QuantClock,
  QuantClosedBy,
  QuantGameBooks,
  QuantGameMechanics,
  QuantGameState,
  QuantOwnQuestion,
  QuantPath,
  QuantPhase,
  QuantQuestionType,
  QuantSecondOpinion,
  QuantStep,
  QuantStepResult,
  QuantSubject,
  QuantVerdict,
  QuizDifficulty,
  QuizQuestion,
  Report,
  ReportAssessment,
  Run,
  ServerEvent,
  SolutionReview,
  StageKind,
} from '@ipp/contracts';

export type Trigger =
  | { type: 'session_started' }
  | { type: 'candidate_message'; text: string; via: 'text' | 'voice'; userId: string }
  | { type: 'code_changed' }
  | { type: 'scratch_changed' }
  /** Full, unredacted run (the interviewer may reason about hidden-test outcomes but must not leak inputs). */
  | { type: 'run_finished'; run: Run; hiddenFailures: number }
  /** `unsure`: the host cannot tell a paste from a completion the editor offered. */
  | { type: 'telemetry'; kind: 'paste' | 'blur'; chars?: number; ms?: number; unsure?: boolean }
  | { type: 'language_changed'; language: Language }
  | { type: 'clock_changed'; durationMin: number | null }
  /** The owner's key was saved, removed or rejected (a quant round's clock may depend on it). */
  | { type: 'key_changed' }
  | { type: 'tick' }
  | { type: 'session_ended' };

export interface StagePosition {
  index: number;
  total: number;
  next: StageKind | null;
}

export interface InterviewContext {
  pad: Pad;
  stage?: StagePosition | null;
  /** How much of `pad.durationMin` the candidate added on the way. */
  addedMin?: number;
  /** Includes interviewerNotes and reference solutions (server-only fields). Tests are omitted. */
  problem: Omit<ProblemContent, 'tests'>;
  language: Language;
  code: string;
  notes: string;
  transcript: Message[];
  recentRuns: Run[];
  privateNotes: string[];
  now: Date;
}

/**
 * A room as the model sees it: a person (the host) interviews, the model only advises them.
 * Unlike `InterviewContext` there may be no problem (a blank room), and the chat is between people.
 */
export interface RoomContext {
  pad: Pad;
  problem: Omit<ProblemContent, 'tests'> | null;
  earlierProblems: string[];
  language: Language;
  code: string;
  notes: string;
  hostNotes: string;
  transcript: Message[];
  recentRuns: Run[];
  now: Date;
}

export type QuantQuestion = Extract<QuizQuestion, { type: 'short' | 'numeric' }>;

/**
 * A market-making game's content (`QuantGame` in `quant_games`), as the
 * interviewer may use it. SERVER-ONLY: `counterparty`, `hints` and `explanation` are its private
 * material. `prompt` is what was posted; `mechanics` is the snapshot the round plays (the same as
 * the content's unless the content changed since). Built from the round's snapshot alone, with
 * empty notes, hints and explanation, when the game's row is gone.
 */
interface QuantGameContent {
  id: string;
  topic: string;
  title: string;
  difficulty: QuizDifficulty;
  prompt: string;
  counterparty: string;
  hints: string[];
  explanation: string;
  mechanics: QuantGameMechanics;
}

interface QuantEntryBase {
  index: number;
  hintRungs: number[];
  followUpAsked: boolean;
}

/** A bank question of the round. `kind` is absent in entries made before games existed. */
interface QuantBankEntry extends QuantEntryBase {
  kind?: 'question';
  question: QuantQuestion;
}

export interface QuantGameSlotEntry extends QuantEntryBase {
  kind: 'game';
  game: QuantGameContent;
  books: QuantGameBooks;
  state: QuantGameState;
}

export type QuantContextEntry = QuantBankEntry | QuantGameSlotEntry;

/**
 * A quant pad as the interviewer sees it (`InterviewerDeps.loadQuantContext`). Unlike
 * `InterviewContext` there is no problem and no code: the round's questions, the scratchpad and
 * the transcript. Later questions are never in it, in any form, until they are posed.
 */
export interface QuantContext {
  pad: Pad;
  stage?: StagePosition | null;
  round: {
    subject?: QuantSubject;
    version: number;
    total: number;
    phase: QuantPhase;
    clock: QuantClock | null;
    path?: QuantPath | null;
    closed: {
      index: number;
      topic: string;
      difficulty: QuizDifficulty;
      hints: number;
      timeSec: number;
      verdict: QuantVerdict | null;
      budgetSec?: number | null;
      closedBy?: QuantClosedBy | null;
    }[];
  };
  /**
   * scope `current`: only the current question (empty unless asking), in full. scope `all` (the
   * assessment): every posed question. Includes the answer, key points, explanation, hints and
   * follow-ups (server-only fields); a game's entry its content and books (`QuantGameSlotEntry`).
   */
  questions: QuantContextEntry[];
  transcript: Message[];
  scratch: string;
  privateNotes: string[];
  now: Date;
}

export type { QuantClock, QuantStep, QuantStepResult };

/**
 * A question a quant room's host posed, as the host's adviser sees it. Any
 * type of the bank. SERVER-ONLY material: the answer, key points, explanation, hints and
 * follow-ups are in `question`, which only the host and the model see.
 */
export interface QuantRoomQuestion {
  index: number;
  question: QuizQuestion | null;
  /** The host wrote it: no bank question, topic or difficulty, at most their private answer. */
  own?: QuantOwnQuestion | null;
  prompt: string;
  topic: string;
  topicTitle: string;
  difficulty: QuizDifficulty;
  type: QuantQuestionType;
  posedAt: string;
  posedMessageId: string | null;
  closedAt: string | null;
  closedBy: QuantClosedBy | null;
  hintRungs: number[];
  followUpAsked: boolean;
  verdict: QuantVerdict | null;
}

export interface QuantRoomContext {
  pad: Pad;
  questions: QuantRoomQuestion[];
  open: number | null;
  transcript: Message[];
  /** The scratchpad (`YDOC.notes`); the whiteboard is a drawing the model cannot see. */
  scratch: string;
  hostNotes: string;
  now: Date;
}

export type ReviewResult =
  | { ok: true; review: SolutionReview }
  | { ok: false; reason: 'no_key' | 'budget' | 'failed'; message?: string };

export type QuantReviewResult =
  | { ok: true; review: QuantSecondOpinion }
  | { ok: false; reason: 'no_key' | 'budget' | 'failed'; message?: string };

export interface NewMessage {
  id?: string;
  kind: 'chat' | 'proactive';
  intent: MessageIntent;
  text: string;
}

export type AiScope = { padId: string } | { userId: string };

export type ResolvedKey =
  | { ok: true; keyId: string; provider: AiProvider; apiKey: string }
  | { ok: false; state: 'missing' | 'rejected' };

export interface InterviewerDeps {
  now(): Date;
  /**
   * The key for one model call (or one burst of calls). Called before every model call, so a
   * deleted or replaced key takes effect immediately; the host refreshes the key's expiry on use.
   * The interviewer keeps the plaintext only inside a small, bounded cache of SDK clients.
   */
  resolveKey(scope: AiScope): Promise<ResolvedKey>;
  keyRejected(scope: AiScope, keyId: string, problem: AiKeyProblem): Promise<void>;
  modelUnavailable?(padId: string, model: AiModelChoice): Promise<void>;
  loadContext(padId: string): Promise<InterviewContext>;
  loadRoomContext?(padId: string): Promise<RoomContext>;
  loadQuantContext?(padId: string, scope?: 'current' | 'all'): Promise<QuantContext | null>;
  /**
   * Quant rooms (optional, like `loadRoomContext`). Null for a pad that is not a quant room. The
   * interviewer never runs a quant room's round: this is only for advising its host.
   */
  loadQuantRoomContext?(padId: string): Promise<QuantRoomContext | null>;
  /**
   * Applies one step to a quant pad's round (`advanceRound` from @ipp/contracts, behind a
   * compare-and-swap on the version) and posts what it says: the interviewer's `say`, then the
   * question it reveals. Refused steps change nothing and post nothing; the interviewer drops
   * their message. Messages posted here do not go through `saveMessage`.
   */
  applyQuantStep?(padId: string, step: QuantStep): Promise<QuantStepResult>;
  saveMessage(padId: string, message: NewMessage): Promise<Message>;
  appendPrivateNote(padId: string, note: string): Promise<void>;
  emit(padId: string, event: ServerEvent): void;
  checkBudget(padId: string): Promise<{ ok: true } | { ok: false; reason: string }>;
  recordUsage?(scope: AiScope, usage: ModelUsage): void;
  log: {
    info(obj: object, msg?: string): void;
    warn(obj: object, msg?: string): void;
    error(obj: object, msg?: string): void;
  };
}

export interface ModelUsage {
  purpose: 'reply' | 'decision' | 'assessment' | 'grade' | 'review' | 'turn';
  model: string;
  provider?: AiProvider;
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
  /**
   * The call's cost in micro-dollars as the provider reported it (OpenRouter's `usage.cost`);
   * preferred over a price-table estimate (pricing.ts) when present.
   */
  reportedCostMicros?: number;
}

export interface InterviewerConfig {
  /** The Anthropic default model (INTERVIEWER_MODEL). */
  model: string;
  models?: Partial<Record<AiProvider, string>>;
}

export interface ShortAnswerGrade {
  score: number;
  feedback: string;
}

export interface DiscussionStep extends ShortAnswerGrade {
  followUp: string;
}

export interface Interviewer {
  handle(padId: string, trigger: Trigger): void;
  release(padId: string): void;
  generateAssessment(padId: string): Promise<ReportAssessment | null>;
  generateRoomAssessment(padId: string): Promise<ReportAssessment | null>;
  generateQuantAssessment(padId: string): Promise<ReportAssessment | null>;
  /** A room host's second opinion on the code as it is now. Never shown to the candidate. */
  reviewSolution(padId: string, question?: string): Promise<ReviewResult>;
  /**
   * A quant room host's second opinion on question `index` (posed): what the candidate has said
   * and written since it was posed, against its solution, the hints the host recorded included;
   * `question` is something the host wants checked. Never shown to the candidate.
   */
  reviewQuantRoom(
    padId: string,
    opts: { index: number; question?: string },
  ): Promise<QuantReviewResult>;
  /**
   * A quant room's assessment, written for its host when they ask, over the quant dimensions
   * (`QUANT_REPORT_DIMENSIONS`): the questions posed, the transcript, the scratchpad, the host's
   * notes and verdicts. It never gives or changes a verdict. Null as for `generateAssessment`.
   */
  generateQuantRoomAssessment(padId: string): Promise<ReportAssessment | null>;
  /**
   * Runs on `userId`'s key; null without a usable key or when the model failed. The question's
   * `hints` and `followUps` are read as `?? []`: a row stored before they existed has neither.
   */
  gradeShortAnswer(
    userId: string,
    question: Extract<QuizQuestion, { type: 'short' }>,
    answer: string,
  ): Promise<ShortAnswerGrade | null>;
  discussShortAnswer(
    userId: string,
    question: Extract<QuizQuestion, { type: 'short' }>,
    turns: DiscussionTurn[],
    final: boolean,
  ): Promise<DiscussionStep | null>;
}

export type { Report };
