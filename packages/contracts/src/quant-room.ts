/**
 * Quant rooms: a pad of kind `room` and format `quant`, in which a person
 * (the host) interviews a candidate on questions of the bank, the way a coding room interviews
 * on a library problem. The round's state is a hosted `QuantRoundState` (quant-round.ts), moved
 * only by the host's steps; this module holds what the host's routes take and return, and the
 * pure helpers both sides of a quant room use.
 *
 * Everything here except `hostedPrompt` / `hostedPick` (what the candidate is shown when a
 * question is posed) and the request bodies is HOST-ONLY: it carries answers, key points,
 * explanations, hint ladders and follow-ups, the host's verdicts and the queue.
 */
import { z } from 'zod';
import { IsoDate, LANGUAGE_LABELS, Slug } from './common';
import {
  QUANT_QUEUE_MAX,
  QuantClosedBy,
  QuantOwnQuestion,
  QuantPhase,
  type QuantPick,
  QuantQuestionType,
  QuantVerdict,
} from './quant-round';
import {
  AnswerFeedback,
  NumericToleranceSpec,
  PublicQuizQuestion,
  QuizDifficulty,
  type QuizQuestion,
  QuizTrack,
} from './quiz';

/** A fence longer than any run of backticks in `code`, so the program cannot close it. */
function fence(code: string): string {
  const longest = Math.max(0, ...[...code.matchAll(/`+/g)].map((m) => m[0].length));
  return '`'.repeat(Math.max(3, longest + 1));
}

const FENCE_LANGUAGE = { cpp: 'cpp', python: 'python', java: 'java' } as const;

export function hostedPrompt(q: QuizQuestion): string {
  const prompt = q.prompt.trim();
  switch (q.type) {
    case 'single':
    case 'multiple': {
      const options = q.choices.map((c) => `- **(${c.id})** ${c.text.trim()}`).join('\n');
      const how = q.type === 'single' ? 'Choose one.' : 'Choose every option that applies.';
      return `${prompt}\n\n${options}\n\n*${how}*`;
    }
    case 'output': {
      const f = fence(q.code);
      return [
        prompt,
        `${f}${FENCE_LANGUAGE[q.language]}\n${q.code.replace(/\n+$/, '')}\n${f}`,
        `*${LANGUAGE_LABELS[q.language]}, ${q.standard}.* Say what it prints, or that it does not compile, fails at runtime, has undefined behaviour or prints something unspecified.`,
      ].join('\n\n');
    }
    case 'short':
    case 'numeric':
      return prompt;
  }
}

export function hostedPick(q: QuizQuestion, topicTitle: string = q.topic): QuantPick {
  return {
    questionId: q.id,
    topic: q.topic,
    topicTitle,
    difficulty: q.difficulty,
    type: q.type,
    prompt: hostedPrompt(q),
    unit: q.type === 'numeric' ? (q.unit ?? null) : null,
    hintsAvailable: q.type === 'short' || q.type === 'numeric' ? (q.hints ?? []).length : 0,
  };
}

/**
 * The host's own question as a pick. `id` must be new: it stands where a bank question's id would.
 * What is made up here shows nowhere: `own` says so in every view.
 */
export const ownPick = (id: string, q: PoseOwnQuestionRequest): QuantPick => ({
  questionId: `own-${id}`,
  topic: 'own-question',
  topicTitle: 'From your interviewer',
  difficulty: 'medium',
  type: 'short',
  prompt: q.prompt,
  unit: null,
  hintsAvailable: 0,
  own: { answer: q.answer || null },
});

/** A question's answer as a person reads it (Markdown), whatever its type. HOST-ONLY. */
export function quizSolution(q: QuizQuestion): string {
  const choice = (id: string) => {
    const c =
      q.type === 'single' || q.type === 'multiple' ? q.choices.find((x) => x.id === id) : null;
    return `**(${id})** ${c?.text.trim() ?? ''}`.trim();
  };
  switch (q.type) {
    case 'single':
      return choice(q.answer);
    case 'multiple':
      return q.answer.map((id) => `- ${choice(id)}`).join('\n');
    case 'output': {
      const a = q.answer;
      if (a.kind === 'output') {
        const f = fence(a.output);
        return `It prints:\n\n${f}\n${a.output.replace(/\n+$/, '')}\n${f}`;
      }
      return {
        compile_error: 'It does not compile.',
        undefined: 'Undefined behaviour.',
        unspecified: 'What it prints is unspecified (or implementation-defined).',
        runtime_error: 'It fails at runtime (raises or throws).',
      }[a.kind];
    }
    case 'short':
      return q.reference;
    case 'numeric': {
      const answer = q.answerText ?? q.answer;
      return q.unit ? `${answer} ${q.unit}` : answer;
    }
  }
}

export const HostQuestionMaterial = PublicQuizQuestion.extend({
  topicTitle: z.string(),
  solution: z.string(),
  correctAnswer: AnswerFeedback.shape.correctAnswer,
  keyPoints: z.array(z.string()),
  explanation: z.string(),
  hints: z.array(z.string()),
  followUps: z.array(z.string()),
  tolerance: NumericToleranceSpec.nullable(),
});
export type HostQuestionMaterial = z.infer<typeof HostQuestionMaterial>;

export const HostRoundQuestion = z.object({
  index: z.int().min(0),
  questionId: Slug,
  topic: Slug,
  topicTitle: z.string(),
  difficulty: QuizDifficulty,
  type: QuantQuestionType,
  prompt: z.string(),
  posedAt: IsoDate,
  posedMessageId: z.string().nullable(),
  closedAt: IsoDate.nullable(),
  closedBy: QuantClosedBy.nullable(),
  timeSec: z.int().nullable(),
  hintRungs: z.array(z.int().min(0)),
  followUpAsked: z.boolean(),
  verdict: QuantVerdict.nullable(),
  /** null for a question that left the bank since, and for the host's own. */
  material: HostQuestionMaterial.nullable(),
  own: QuantOwnQuestion.nullable().default(null),
});
export type HostRoundQuestion = z.infer<typeof HostRoundQuestion>;

export const HostQueueItem = z.object({
  questionId: Slug,
  /** null if it is no longer an active question of the bank (it cannot be posed then). */
  material: HostQuestionMaterial.nullable(),
});
export type HostQueueItem = z.infer<typeof HostQueueItem>;

/** `HostView.round`: a quant room's round as its host sees it. HOST-ONLY. */
export const HostRoundView = z.object({
  version: z.int().min(0),
  phase: QuantPhase,
  ended: z.boolean(),
  open: z.int().min(0).nullable(),
  questions: z.array(HostRoundQuestion),
  queue: z.array(HostQueueItem),
});
export type HostRoundView = z.infer<typeof HostRoundView>;

export const UpdateQuantQueueRequest = z.object({
  questionIds: z.array(Slug).max(QUANT_QUEUE_MAX),
  /** The queue the desk showed, so that a stale desk cannot drop what another one added. */
  was: z.array(Slug).max(QUANT_QUEUE_MAX).optional(),
});
export type UpdateQuantQueueRequest = z.infer<typeof UpdateQuantQueueRequest>;

export const PoseQuantQuestionRequest = z.object({ questionId: Slug });
export type PoseQuantQuestionRequest = z.infer<typeof PoseQuantQuestionRequest>;

export const QUANT_OWN_CHARS = 4000;

export const PoseOwnQuestionRequest = z.object({
  prompt: z.string().trim().min(1).max(QUANT_OWN_CHARS),
  answer: z.string().trim().max(QUANT_OWN_CHARS).default(''),
});
export type PoseOwnQuestionRequest = z.infer<typeof PoseOwnQuestionRequest>;

export const RecordQuantHintRequest = z.object({
  index: z.int().min(0),
  rung: z.int().min(0),
});
export type RecordQuantHintRequest = z.infer<typeof RecordQuantHintRequest>;

export const UndoQuantHintRequest = z.object({
  index: z.int().min(0),
  /** How many hints the desk showed; any other number now, and nothing is taken back. */
  given: z.int().min(1),
});
export type UndoQuantHintRequest = z.infer<typeof UndoQuantHintRequest>;

export const RecordQuantFollowUpRequest = z.object({
  index: z.int().min(0),
  asked: z.boolean().default(true),
});
export type RecordQuantFollowUpRequest = z.infer<typeof RecordQuantFollowUpRequest>;

export const HostVerdictInput = z.object({
  score: z.number().min(0).max(1),
  summary: z.string().trim().max(4000),
});
export type HostVerdictInput = z.infer<typeof HostVerdictInput>;

export const CloseQuantQuestionRequest = z.object({
  index: z.int().min(0),
  verdict: HostVerdictInput.nullable().default(null),
});
export type CloseQuantQuestionRequest = z.infer<typeof CloseQuantQuestionRequest>;

export const SetQuantVerdictRequest = z.object({
  index: z.int().min(0),
  verdict: HostVerdictInput,
});
export type SetQuantVerdictRequest = z.infer<typeof SetQuantVerdictRequest>;

const param = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.optional(),
  );

export const HostBankQuery = z.object({
  track: param(QuizTrack),
  topic: param(Slug),
  subtopic: param(z.string().trim().max(200)),
  difficulty: param(QuizDifficulty),
  type: param(QuantQuestionType),
  q: param(z.string().trim().max(200)),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export type HostBankQuery = z.infer<typeof HostBankQuery>;

export const HostBankStatus = z.enum(['available', 'queued', 'posed']);
export type HostBankStatus = z.infer<typeof HostBankStatus>;

export const HostBankItem = HostQuestionMaterial.extend({ status: HostBankStatus });
export type HostBankItem = z.infer<typeof HostBankItem>;

export const HostBankPage = z.object({
  total: z.int().min(0),
  limit: z.int(),
  offset: z.int(),
  items: z.array(HostBankItem),
  topics: z.array(
    z.object({ slug: Slug, title: z.string(), track: QuizTrack, questionCount: z.int() }),
  ),
  /** The subtopics of `topic` when the query names one (empty otherwise), sorted. */
  subtopics: z.array(z.string()),
});
export type HostBankPage = z.infer<typeof HostBankPage>;

export const QuantSecondOpinionRequest = z.object({
  index: z.int().min(0).optional(),
  question: z.string().trim().max(1000).optional(),
});
export type QuantSecondOpinionRequest = z.infer<typeof QuantSecondOpinionRequest>;

export const QuantSecondOpinion = z.object({
  index: z.int().min(0),
  /**
   *  correct         the candidate has the answer, with sound reasoning
   *  partly_correct  on the right track, or right with a gap in the reasoning
   *  incorrect       a wrong answer or a wrong method
   *  not_yet         nothing to judge yet: no answer and no committed approach
   *  unclear         the record does not say (most of it was said aloud, say)
   */
  verdict: z.enum(['correct', 'partly_correct', 'incorrect', 'not_yet', 'unclear']),
  summary: z.string(),
  covered: z.array(z.string()),
  missing: z.array(z.string()),
  followUps: z.array(z.string()),
  /** A score the AI would give now, 0..1; null when there is nothing to score yet. */
  suggestedScore: z.number().min(0).max(1).nullable(),
  answer: z.string().nullable(),
  model: z.string(),
  createdAt: IsoDate,
});
export type QuantSecondOpinion = z.infer<typeof QuantSecondOpinion>;
