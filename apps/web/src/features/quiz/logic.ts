import {
  type AnswerFeedback,
  EXAM_PACES,
  type ExamPace,
  type Language,
  type NewAttemptRequest,
  NUMERIC_INPUT_MAX,
  type OutputAnswer,
  type PublicQuizQuestion,
  parseNumeric,
  type QuizAttempt,
  type QuizMode,
  type QuizResponse,
  type QuizTopicStats,
  STAGE_TOPICS_MAX,
  type Track,
} from '@ipp/contracts';
import { type Segment, splitMath } from '@/components/math-guard';
import { humanize } from '@/lib/format';

export function quizTitle(
  slugs: readonly string[],
  topics: readonly Pick<QuizTopicStats, 'slug' | 'title'>[],
): string {
  const titles = slugs.map((s) => topics.find((t) => t.slug === s)?.title ?? humanize(s));
  return titles.length === 1 ? `${titles[0]} quiz` : `Quiz: ${titles.join(', ')}`;
}

export type OutputKind = OutputAnswer['kind'];

export type Draft =
  | { type: 'single'; choice: string | null }
  | { type: 'multiple'; choices: string[] }
  | { type: 'output'; kind: OutputKind | null; output: string }
  | { type: 'short'; text: string }
  /** `checked`: Submit was pressed, so a value that cannot be sent says why (until it can). */
  | { type: 'numeric'; value: string; checked?: boolean };

export const SHORT_MAX = 4000;

export function emptyDraft(q: PublicQuizQuestion): Draft {
  switch (q.type) {
    case 'single':
      return { type: 'single', choice: null };
    case 'multiple':
      return { type: 'multiple', choices: [] };
    case 'output':
      return { type: 'output', kind: null, output: '' };
    case 'short':
      return { type: 'short', text: '' };
    case 'numeric':
      return { type: 'numeric', value: '' };
  }
}

/** Nothing chosen or typed. */
export function isEmptyDraft(q: PublicQuizQuestion, d: Draft | undefined): boolean {
  if (!d) return true;
  if (d.type === 'short') return !d.text.trim();
  if (d.type === 'numeric') return !d.value.trim();
  return JSON.stringify(d) === JSON.stringify(emptyDraft(q));
}

/** A draft read back from storage, or null when it does not fit the question as it is now. */
export function parseDraft(q: PublicQuizQuestion, raw: unknown): Draft | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (r.type !== q.type) return null;
  const isChoice = (v: unknown): v is string =>
    typeof v === 'string' && Boolean(q.choices?.some((c) => c.id === v));
  switch (q.type) {
    case 'single':
      return isChoice(r.choice) ? { type: 'single', choice: r.choice } : null;
    case 'multiple':
      return Array.isArray(r.choices) && r.choices.every(isChoice)
        ? { type: 'multiple', choices: r.choices }
        : null;
    case 'output': {
      const kind = outputKindsFor(q.code?.language ?? 'cpp').find((k) => k.kind === r.kind)?.kind;
      return kind && typeof r.output === 'string'
        ? { type: 'output', kind, output: r.output }
        : null;
    }
    case 'short':
      return typeof r.text === 'string'
        ? { type: 'short', text: r.text.slice(0, SHORT_MAX) }
        : null;
    case 'numeric':
      return typeof r.value === 'string'
        ? { type: 'numeric', value: r.value.slice(0, NUMERIC_INPUT_MAX) }
        : null;
  }
}

export function draftFromResponse(q: PublicQuizQuestion, r: QuizResponse | undefined): Draft {
  if (!r || r.type !== q.type) return emptyDraft(q);
  switch (r.type) {
    case 'single':
      return { type: 'single', choice: r.choice };
    case 'multiple':
      return { type: 'multiple', choices: [...r.choices] };
    case 'output':
      return {
        type: 'output',
        kind: r.answer.kind,
        output: r.answer.kind === 'output' ? r.answer.output : '',
      };
    case 'short':
      return { type: 'short', text: r.text };
    case 'numeric':
      return { type: 'numeric', value: r.value };
  }
}

export function toResponse(d: Draft): QuizResponse | null {
  switch (d.type) {
    case 'single':
      return d.choice ? { type: 'single', choice: d.choice } : null;
    case 'multiple':
      return d.choices.length ? { type: 'multiple', choices: [...d.choices].sort() } : null;
    case 'output':
      if (!d.kind) return null;
      if (d.kind === 'output')
        return d.output.trim()
          ? { type: 'output', answer: { kind: 'output', output: d.output } }
          : null;
      return { type: 'output', answer: { kind: d.kind } };
    case 'short': {
      const text = d.text.trim();
      return text ? { type: 'short', text: text.slice(0, SHORT_MAX) } : null;
    }
    case 'numeric': {
      const value = d.value.trim();
      return value && !numericProblem(value) ? { type: 'numeric', value } : null;
    }
  }
}

export const NUMERIC_HINT = 'A fraction, a decimal to 3 significant figures, or a percentage.';
export const NUMERIC_PLACEHOLDER = 'e.g. 5/36 or 0.139';

/**
 * Why a typed numeric answer cannot be sent, or null when it can (or nothing is typed yet).
 * Checked here so the user hears it at once rather than from the server.
 */
export function numericProblem(value: string): string | null {
  const v = value.trim();
  if (!v || parseNumeric(v) !== null) return null;
  return 'Enter a number, like 5/36, 0.139 or 13.9%.';
}

/** Something is typed that Submit cannot send: it shows `numericProblem` instead. */
export type UnsavedAnswer = { question: PublicQuizQuestion; response: QuizResponse };

/** The answers of an exam that could be sent and differ from what the server has. */
export function unsavedAnswers(
  questions: readonly PublicQuizQuestion[],
  drafts: Readonly<Record<string, Draft>>,
  saved: Readonly<Record<string, QuizResponse>>,
): UnsavedAnswer[] {
  return questions.flatMap((question) => {
    const draft = drafts[question.id];
    const response = draft ? toResponse(draft) : null;
    const same = JSON.stringify(response) === answerForm(question, saved[question.id]);
    return response && !same ? [{ question, response }] : [];
  });
}

/** A recorded answer as the JSON of what `toResponse` gives, so that the two compare. */
export const answerForm = (q: PublicQuizQuestion, r: QuizResponse | null | undefined) =>
  r ? JSON.stringify(toResponse(draftFromResponse(q, r))) : null;

/** The answers and feedback in `attempt` that `known` lacks, or null when there are none. */
export function newsIn(
  attempt: Pick<QuizAttempt, 'responses' | 'feedback'>,
  known: {
    responses: Readonly<Record<string, QuizResponse>>;
    feedback: Readonly<Record<string, AnswerFeedback>>;
  },
) {
  const feedback = attempt.feedback.filter((f) => {
    const mine = known.feedback[f.questionId];
    return !mine || (mine.needsSelfGrade && !f.needsSelfGrade);
  });
  const responses = Object.entries(attempt.responses).filter(
    // An answer without its feedback here was given elsewhere too, perhaps differently.
    ([id]) => !known.responses[id] || feedback.some((f) => f.questionId === id),
  );
  if (responses.length === 0 && feedback.length === 0) return null;
  return {
    responses: Object.fromEntries(responses),
    feedback: Object.fromEntries(feedback.map((f) => [f.questionId, f])),
  };
}

export const isUnsendable = (d: Draft) => d.type === 'numeric' && numericProblem(d.value) !== null;

/** A value with the question's unit (always a word, never `%`) after it: `6 rolls`. */
const withUnit = (value: string, unit: string | null) => (unit ? `${value} ${unit}` : value);

function numericCorrect(q: PublicQuizQuestion, f: AnswerFeedback): string {
  const a = typeof f.correctAnswer === 'string' ? f.correctAnswer : '';
  return parseNumeric(a) !== null ? withUnit(a, q.unit) : a;
}

export function outputKindsFor(
  language: Language,
): { kind: OutputKind; label: string; hint: string }[] {
  const prints = {
    kind: 'output' as const,
    label: 'Prints exactly',
    hint: 'Type the output. Whitespace is collapsed when comparing.',
  };
  if (language === 'cpp') {
    return [
      prints,
      { kind: 'compile_error', label: 'Compile error', hint: 'The program is ill-formed.' },
      {
        kind: 'undefined',
        label: 'Undefined behaviour',
        hint: 'The standard places no requirements on the result.',
      },
      {
        kind: 'unspecified',
        label: 'Unspecified / implementation-defined',
        hint: 'Valid, but the output depends on the implementation.',
      },
    ];
  }
  return [
    prints,
    {
      kind: 'runtime_error',
      label: language === 'python' ? 'Raises an exception' : 'Throws an exception',
      hint:
        language === 'python'
          ? 'An uncaught exception ends the program.'
          : 'An uncaught exception or error ends the program.',
    },
  ];
}

const OUTPUT_KIND_LABEL: Record<OutputKind, string> = {
  output: 'Prints',
  compile_error: 'Compile error',
  undefined: 'Undefined behaviour',
  unspecified: 'Unspecified / implementation-defined',
  runtime_error: 'Runtime error',
};

function formatOutputAnswer(a: OutputAnswer): string {
  return a.kind === 'output' ? a.output : OUTPUT_KIND_LABEL[a.kind];
}

export const choiceLetter = (i: number) => String.fromCharCode(65 + i);

function choiceLabel(q: PublicQuizQuestion, id: string): string {
  const i = q.choices?.findIndex((c) => c.id === id) ?? -1;
  const c = i >= 0 ? q.choices?.[i] : undefined;
  return c ? `${choiceLetter(i)}. ${c.text}` : id;
}

export function formatResponse(q: PublicQuizQuestion, r: QuizResponse | undefined): string | null {
  if (!r) return null;
  switch (r.type) {
    case 'single':
      return choiceLabel(q, r.choice);
    case 'multiple':
      return r.choices.map((id) => choiceLabel(q, id)).join('\n');
    case 'output':
      return r.answer.kind === 'output' ? r.answer.output : OUTPUT_KIND_LABEL[r.answer.kind];
    case 'short':
      return r.text;
    case 'numeric':
      return withUnit(r.value, q.unit);
  }
}

export function formatCorrect(q: PublicQuizQuestion, f: AnswerFeedback): string {
  if (q.type === 'numeric') return numericCorrect(q, f);
  const a = f.correctAnswer;
  if (typeof a === 'string') return q.type === 'single' ? choiceLabel(q, a) : a;
  if (Array.isArray(a)) return a.map((id) => choiceLabel(q, id)).join('\n');
  return formatOutputAnswer(a);
}

export function correctChoiceIds(f: AnswerFeedback | undefined): string[] {
  if (!f) return [];
  if (typeof f.correctAnswer === 'string') return [f.correctAnswer];
  if (Array.isArray(f.correctAnswer)) return f.correctAnswer;
  return [];
}

export type Outcome = 'correct' | 'partial' | 'incorrect' | 'pending';

export function outcomeOf(f: AnswerFeedback | undefined): Outcome | null {
  if (!f) return null;
  if (f.needsSelfGrade) return 'pending';
  if (f.correct) return 'correct';
  return f.score > 0 ? 'partial' : 'incorrect';
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  correct: 'Correct',
  partial: 'Partly correct',
  incorrect: 'Incorrect',
  pending: 'Grade yourself',
};

export const TYPE_LABEL: Record<PublicQuizQuestion['type'], string> = {
  single: 'Single choice',
  multiple: 'Select all that apply',
  output: 'What does this program do?',
  short: 'Open question',
  numeric: 'Numeric answer',
};

export const GRADED_BY_LABEL: Record<AnswerFeedback['gradedBy'], string> = {
  auto: 'Graded automatically',
  ai: 'Graded by the AI against key points',
  self: 'Self-graded',
};

const stripMarkdown = (md: string) =>
  md
    .replace(/\*\*([^*]*)\*\*/g, '$1')
    .replace(/(^|\s)[#>]+\s/g, '$1')
    .replace(/\*/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

/**
 * A markdown prompt as one line of plain text and inline math, for compact lists: code blocks
 * dropped, code spans and emphasis as their text, cut to `max` characters but never inside a
 * formula. The dollars of a code span stay text: a math segment is only ever real math.
 */
export function summarySegments(md: string, max = 140): Segment[] {
  const parts: Segment[] = [];
  const push = (kind: Segment['kind'], text: string) => {
    const last = parts.at(-1);
    if (kind === 'text' && last?.kind === 'text') last.text += text;
    else parts.push({ kind, text });
  };
  for (const s of splitMath(md.replace(/```[\s\S]*?```/g, ' '))) {
    if (s.kind === 'math') {
      const tex = s.text.startsWith('$$') ? s.text.slice(2, -2) : s.text.slice(1, -1);
      push('math', `$${tex.replace(/\s+/g, ' ').trim()}$`);
    } else if (s.kind === 'code') push('text', s.text.replace(/^(`+)([\s\S]*)\1$/, '$2'));
    else push('text', stripMarkdown(s.text));
  }
  for (const p of parts) if (p.kind === 'text') p.text = p.text.replace(/\s+/g, ' ');
  const first = parts[0];
  if (first?.kind === 'text') first.text = first.text.trimStart();
  const last = parts.at(-1);
  if (last?.kind === 'text') last.text = last.text.trimEnd();

  const length = parts.reduce((n, p) => n + p.text.length, 0);
  if (length <= max) return parts.filter((p) => p.text);
  // max - 1 characters and an ellipsis; a formula that does not fit is left out whole.
  const out: Segment[] = [];
  let room = max - 1;
  for (const p of parts) {
    if (p.text.length <= room) {
      out.push(p);
      room -= p.text.length;
      continue;
    }
    if (p.kind === 'text') out.push({ kind: 'text', text: p.text.slice(0, room) });
    break;
  }
  const end = out.at(-1);
  if (end?.kind === 'text') end.text = `${end.text.trimEnd()}…`;
  else out.push({ kind: 'text', text: '…' });
  return out.filter((p) => p.text);
}

export function promptSummary(md: string, max = 140): string {
  return summarySegments(md, max)
    .map((s) => s.text)
    .join('');
}

function choiceIndexForKey(key: string, count: number): number | null {
  let i: number | null = null;
  if (/^[1-9]$/.test(key)) i = Number(key) - 1;
  else if (/^[a-z]$/i.test(key)) i = key.toUpperCase().charCodeAt(0) - 65;
  return i !== null && i < count ? i : null;
}

export function draftForKey(q: PublicQuizQuestion, draft: Draft, key: string): Draft | null {
  if ((draft.type === 'single' || draft.type === 'multiple') && q.choices) {
    const i = choiceIndexForKey(key, q.choices.length);
    const c = i === null ? undefined : q.choices[i];
    if (!c) return null;
    if (draft.type === 'single') return { type: 'single', choice: c.id };
    return {
      type: 'multiple',
      choices: draft.choices.includes(c.id)
        ? draft.choices.filter((x) => x !== c.id)
        : [...draft.choices, c.id],
    };
  }
  if (draft.type === 'output' && /^[1-9]$/.test(key)) {
    const k = outputKindsFor(q.code?.language ?? 'cpp')[Number(key) - 1];
    return k ? { ...draft, kind: k.kind } : null;
  }
  return null;
}

export function resumeIndex(
  questions: PublicQuizQuestion[],
  responses: Record<string, QuizResponse>,
  feedback: AnswerFeedback[],
  mode: QuizMode,
): number {
  const done = (q: PublicQuizQuestion) => {
    if (mode === 'exam') return Boolean(responses[q.id]);
    const f = feedback.find((x) => x.questionId === q.id);
    return Boolean(f && !f.needsSelfGrade);
  };
  const i = questions.findIndex((q) => !done(q));
  return i === -1 ? Math.max(0, questions.length - 1) : i;
}

export const MODE_LABEL: Record<QuizMode, string> = {
  practice: 'Practice',
  exam: 'Exam',
  discussion: 'Discussion',
};

export const SETUP_MODES = ['practice', 'exam'] as const satisfies readonly QuizMode[];
export type SetupMode = (typeof SETUP_MODES)[number];

const MODE_HINT: Record<SetupMode, string> = {
  practice: 'You see the answer after each question.',
  exam: 'Answers are held back until you finish.',
};

export const modeHint = (mode: SetupMode): string => MODE_HINT[mode];

export const QUIZ_COUNTS = ['5', '10', '20', '30'] as const;

export const PRACTICE_ROUND = 10;

const PACES = ['none', '1', '2', '3'] as const satisfies readonly ('none' | `${ExamPace}`)[];

export const PACE_OPTIONS = PACES.map((p) => ({
  value: p,
  label: p === 'none' ? 'None' : `${p} min`,
}));

const paceOf = (p: (typeof PACES)[number]): ExamPace | undefined =>
  EXAM_PACES.find((n) => String(n) === p);

/** The format of many first-round assessments. */
export const TIMED_PRESET = {
  topics: ['probability'],
  type: 'numeric',
  mode: 'exam',
  count: 15,
  minutesPerQuestion: 3,
  focusWeak: true,
} as const satisfies NewAttemptRequest;

export interface QuizSetup {
  topics: string[];
  mode: SetupMode;
  difficulty: 'any' | 'easy' | 'medium' | 'hard';
  count: (typeof QUIZ_COUNTS)[number];
  focusWeak: boolean;
  /** Minutes a question. Only an exam has it, but it is remembered in practice too. */
  pace: (typeof PACES)[number];
}

const DEFAULT_SETUP: QuizSetup = {
  topics: [],
  mode: 'practice',
  difficulty: 'any',
  count: '10',
  focusWeak: true,
  pace: 'none',
};

/** One remembered setup per track, so one track's topics never carry into the other. */
export const setupStorageKey = (track: Track) => `ipp.quiz.setup.${track}`;
export const LEGACY_SETUP_STORAGE_KEY = 'ipp.quiz.setup';

export function parseSetup(raw: unknown): QuizSetup {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(v as T) ? (v as T) : fallback;
  return {
    topics: Array.isArray(r.topics)
      ? [...new Set(r.topics.filter((t): t is string => typeof t === 'string'))]
      : [],
    mode: pick(r.mode, SETUP_MODES, DEFAULT_SETUP.mode),
    difficulty: pick(r.difficulty, ['any', 'easy', 'medium', 'hard'], DEFAULT_SETUP.difficulty),
    count: pick(r.count, QUIZ_COUNTS, DEFAULT_SETUP.count),
    focusWeak: typeof r.focusWeak === 'boolean' ? r.focusWeak : DEFAULT_SETUP.focusWeak,
    pace: pick(r.pace, PACES, DEFAULT_SETUP.pace),
  };
}

export const setupRequest = (s: QuizSetup): NewAttemptRequest => ({
  topics: s.topics,
  mode: s.mode,
  difficulty: s.difficulty === 'any' ? undefined : s.difficulty,
  count: Number(s.count),
  focusWeak: s.focusWeak,
  minutesPerQuestion: s.mode === 'exam' ? paceOf(s.pace) : undefined,
});

/** The whole time an exam with this setup allows, or null without a limit. */
export function setupMinutes(matching: number, s: QuizSetup): number | null {
  const pace = setupRequest(s).minutesPerQuestion;
  return pace ? pace * Math.min(matching, Number(s.count)) : null;
}

export const quizQuestionCount = (t: { questionCount: number; shortCount: number }) =>
  t.questionCount - t.shortCount;

/** How many questions a quiz with this setup can draw on. */
export function matchingCount(
  topics: readonly Pick<QuizTopicStats, 'questionCount' | 'shortCount' | 'practiceByDifficulty'>[],
  difficulty: QuizSetup['difficulty'],
): number {
  return topics.reduce(
    (n, t) =>
      n +
      (difficulty === 'any'
        ? quizQuestionCount(t)
        : (t.practiceByDifficulty?.[difficulty] ?? quizQuestionCount(t))),
    0,
  );
}

export function setupSummary(
  matching: number,
  setup: Pick<QuizSetup, 'difficulty' | 'count'>,
  topics: readonly { questionCount: number; shortCount: number }[],
) {
  if (topics.every((t) => quizQuestionCount(t) === 0) && topics.some((t) => t.shortCount > 0))
    return 'Only open questions: browse them, or take an interview';
  const level = setup.difficulty === 'any' ? '' : `${setup.difficulty} `;
  if (matching === 0) return `No ${level}questions on these topics`;
  if (matching === 1) return `Only 1 ${level}question to ask`;
  if (matching < Number(setup.count)) return `All ${matching} matching questions`;
  return `${matching} ${level}questions to draw from`;
}

export function interviewTopics(
  topics: readonly (string | { slug: string; shortCount: number })[],
) {
  const slugs = topics
    .filter((t) => typeof t === 'string' || t.shortCount > 0)
    .map((t) => (typeof t === 'string' ? t : t.slug));
  return [...new Set(slugs)].slice(0, STAGE_TOPICS_MAX);
}

export const interviewLabel = (topics: number) =>
  topics === 1 ? 'Interview on this topic' : 'Interview on these topics';
