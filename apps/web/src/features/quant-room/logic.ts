import {
  type HostBankPage,
  type HostBankQuery,
  type HostBankStatus,
  type HostQuestionMaterial,
  type HostRoundQuestion,
  type HostRoundView,
  LANGUAGE_LABELS,
  type PublicQuizQuestion,
  QUANT_HOSTED_HINTS_MAX,
  QUANT_QUEUE_MAX,
  type QuantQuestionType,
  type QuantRoundView,
  type QuantSecondOpinion,
  type QuizBank,
  type QuizDifficulty,
  type Track,
} from '@ipp/contracts';
import { splitMath } from '@/components/math-guard';
import { plural } from '@/lib/format';
import { topicsOf } from '@/lib/track';

export const TYPE_LABEL: Record<QuantQuestionType, string> = {
  single: 'Single choice',
  multiple: 'Multiple choice',
  output: 'Program output',
  short: 'Open-ended',
  numeric: 'Numeric',
};

export const STATUS_LABEL: Record<HostBankStatus, string | null> = {
  available: null,
  queued: 'Queued',
  posed: 'Asked',
};

const FENCE_LANGUAGE = { cpp: 'cpp', python: 'python', java: 'java' } as const;

function fence(code: string): string {
  const longest = Math.max(0, ...[...code.matchAll(/`+/g)].map((m) => m[0].length));
  return '`'.repeat(Math.max(3, longest + 1));
}

export function composedPrompt(
  q: Pick<PublicQuizQuestion, 'type' | 'prompt' | 'choices' | 'code'>,
): string {
  const prompt = q.prompt.trim();
  if ((q.type === 'single' || q.type === 'multiple') && q.choices) {
    const options = q.choices.map((c) => `- **(${c.id})** ${c.text.trim()}`).join('\n');
    const how = q.type === 'single' ? 'Choose one.' : 'Choose every option that applies.';
    return `${prompt}\n\n${options}\n\n*${how}*`;
  }
  if (q.type === 'output' && q.code) {
    const f = fence(q.code.source);
    return [
      prompt,
      `${f}${FENCE_LANGUAGE[q.code.language]}\n${q.code.source.replace(/\n+$/, '')}\n${f}`,
      `*${LANGUAGE_LABELS[q.code.language]}, ${q.code.standard}.* Say what it prints, or that it does not compile, fails at runtime, has undefined behaviour or prints something unspecified.`,
    ].join('\n\n');
  }
  return prompt;
}

export function promptLine(prompt: string, max = 160): string {
  const line = prompt
    .replace(/```[\s\S]*?```/g, ' [code] ')
    .replace(/\s+/g, ' ')
    .trim();
  if (line.length <= max) return line;
  // A formula or a span of code cut short shows as its source, so it stays whole or goes.
  let out = '';
  for (const { kind, text } of splitMath(line)) {
    const room = max - 1 - out.length;
    if (text.length <= room || (kind !== 'text' && out === '')) out += text;
    else {
      if (kind === 'text') out += text.slice(0, room);
      break;
    }
  }
  return `${out.trimEnd()}…`;
}

export const OWN_QUESTION = 'Your own question';

/** What the host has to judge an answer by: the bank's solution, or their own note of it. */
export function answerOf(
  q: Pick<HostRoundQuestion, 'material' | 'own'>,
): Pick<HostQuestionMaterial, 'solution' | 'tolerance'> | null {
  if (q.own) return q.own.answer ? { solution: q.own.answer, tolerance: null } : null;
  return q.material;
}

export const queueIds = (round: Pick<HostRoundView, 'queue'>): string[] =>
  round.queue.map((q) => q.questionId);

export function addToQueue(ids: readonly string[], id: string): string[] {
  if (ids.includes(id) || ids.length >= QUANT_QUEUE_MAX) return [...ids];
  return [...ids, id];
}

export const removeFromQueue = (ids: readonly string[], id: string): string[] =>
  ids.filter((x) => x !== id);

export function moveInQueue(ids: readonly string[], id: string, delta: number): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const to = Math.max(0, Math.min(ids.length - 1, from + delta));
  if (to === from) return [...ids];
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/** The first queued question that can still be posed (one that left the bank cannot). */
export function nextInQueue(round: Pick<HostRoundView, 'queue'>) {
  return round.queue.find((q) => q.material !== null) ?? null;
}

export function openQuestion(round: HostRoundView | null): HostRoundQuestion | null {
  if (!round || round.open === null) return null;
  return round.questions.find((q) => q.index === round.open) ?? null;
}

export function newerHostRound(
  a: HostRoundView | null | undefined,
  b: HostRoundView,
): HostRoundView {
  return a && a.version > b.version ? a : b;
}

const authoredGiven = (q: Pick<HostRoundQuestion, 'hintRungs'>) =>
  q.hintRungs.filter((r) => r > 0).length;

export const ownGiven = (q: Pick<HostRoundQuestion, 'hintRungs'>) =>
  q.hintRungs.filter((r) => r === 0).length;

export const canRecordHint = (q: Pick<HostRoundQuestion, 'hintRungs'>) =>
  q.hintRungs.length < QUANT_HOSTED_HINTS_MAX;

/** The next authored rung (1-based) the host would give, or null once the ladder is used up. */
function nextRung(
  q: Pick<HostRoundQuestion, 'hintRungs'>,
  ladder: readonly string[],
): number | null {
  const given = authoredGiven(q);
  return given < ladder.length && canRecordHint(q) ? given + 1 : null;
}

type Rung = { rung: number; text: string; state: 'given' | 'next' | 'later' };

export function hintLadder(
  q: Pick<HostRoundQuestion, 'hintRungs'>,
  ladder: readonly string[],
): Rung[] {
  const given = authoredGiven(q);
  const next = nextRung(q, ladder);
  return ladder.map((text, i) => ({
    rung: i + 1,
    text,
    state: i < given ? 'given' : i + 1 === next ? 'next' : 'later',
  }));
}

export function openSeconds(
  q: Pick<HostRoundQuestion, 'posedAt' | 'closedAt' | 'timeSec'>,
  now: number,
): number {
  if (q.timeSec !== null) return q.timeSec;
  const end = q.closedAt ? Date.parse(q.closedAt) : now;
  return Math.max(0, Math.floor((end - Date.parse(q.posedAt)) / 1000));
}

export function hintsSummary(rungs: readonly number[], own = 'of your own'): string {
  if (rungs.length === 0) return 'No hints';
  const authored = rungs.filter((r) => r > 0);
  const mine = rungs.length - authored.length;
  const parts: string[] = [];
  if (authored.length)
    parts.push(
      authored.length === 1
        ? `rung ${authored[0]}`
        : `rungs ${authored.slice(0, -1).join(', ')} and ${authored.at(-1)}`,
    );
  if (mine) parts.push(`${mine === 1 ? 'one' : mine} ${own}`);
  return `${plural(rungs.length, 'hint')}: ${parts.join(', and ')}`;
}

export const SCORE_STEPS = [0, 0.25, 0.5, 0.75, 1] as const;

export const SCORE_LABEL: Record<(typeof SCORE_STEPS)[number], string> = {
  0: 'Missed',
  0.25: 'Weak',
  0.5: 'Partly',
  0.75: 'Good',
  1: 'Full',
};

export const pct = (score: number) => `${Math.round(score * 100)}%`;

export function nearestStep(score: number): (typeof SCORE_STEPS)[number] {
  let best: (typeof SCORE_STEPS)[number] = SCORE_STEPS[0];
  for (const s of SCORE_STEPS) if (Math.abs(s - score) < Math.abs(best - score)) best = s;
  return best;
}

export type VerdictDraft = { score: number | null; summary: string };
export const EMPTY_VERDICT: VerdictDraft = { score: null, summary: '' };

export function verdictOf(d: VerdictDraft): { score: number; summary: string } | null {
  if (d.score === null) return null;
  return { score: d.score, summary: d.summary.trim().slice(0, 4000) };
}

const hasNote = (d: VerdictDraft) => d.summary.trim() !== '';

export const hasDraft = (d: VerdictDraft) => d.score !== null || hasNote(d);

/** A note that cannot be part of a verdict, because no score was chosen. */
export const isUnscoredNote = (d: VerdictDraft) => d.score === null && hasNote(d);

/** What closing the question does with a draft that has something in it. */
export function closingNote(index: number, d: VerdictDraft): string {
  const q = `Question ${index + 1}`;
  return d.score === null
    ? `${q} closes without a verdict, and your note on it goes to My notes.`
    : `${q} closes with your ${pct(d.score)}${hasNote(d) ? ' and your note' : ''}.`;
}

export const verdictEditable = (
  q: Pick<HostRoundQuestion, 'closedAt' | 'verdict'>,
  ended: boolean,
) => q.closedAt !== null && (!ended || q.verdict === null);

type Tone = 'ok' | 'bad' | 'warn' | 'neutral';
export const OPINION_VERDICT: Record<QuantSecondOpinion['verdict'], { label: string; tone: Tone }> =
  {
    correct: { label: 'Correct', tone: 'ok' },
    partly_correct: { label: 'Partly correct', tone: 'warn' },
    incorrect: { label: 'Incorrect', tone: 'bad' },
    not_yet: { label: 'Nothing to judge yet', tone: 'neutral' },
    unclear: { label: 'Cannot tell', tone: 'neutral' },
  };

export function defaultOpinionIndex(round: HostRoundView | null): number | null {
  if (!round) return null;
  return round.open ?? round.questions.at(-1)?.index ?? null;
}

export function hostedWaiting(
  round: Pick<QuantRoundView, 'questions'>,
  ended: boolean,
): { title: string; body: string } {
  if (ended)
    return {
      title: 'The interview has ended',
      body:
        round.questions.length === 0
          ? 'No question was asked.'
          : `${plural(round.questions.length, 'question')} asked. They are listed below.`,
    };
  if (round.questions.length === 0)
    return {
      title: 'Your interviewer will post a question here',
      body: 'When they do, it shows here and in the chat. Until then, say hello in the chat; the scratchpad and whiteboard are shared.',
    };
  return {
    title: 'Waiting for the next question',
    body: 'Your interviewer closed the last one. The next appears here when they post it.',
  };
}

export function hostedEndNote(round: Pick<QuantRoundView, 'questions' | 'phase'>): string {
  const asked = round.questions.length;
  if (asked === 0)
    return 'No question was asked. The report keeps the chat, the scratchpad and your notes.';
  const open = round.phase === 'asking';
  return open
    ? `Question ${asked} is still open: ending closes it as unfinished. You can still give a verdict on any question that has none in the report.`
    : `${plural(asked, 'question')} asked. You can still give a verdict on any question that has none in the report.`;
}

export type BankQuery = {
  track?: Track;
  topic?: string;
  subtopic?: string;
  difficulty?: QuizDifficulty;
  type?: QuantQuestionType;
  q?: string;
  offset: number;
};

const BANK_PAGE = 30;
export const NO_BANK_FILTERS: BankQuery = { offset: 0 };

export function withFilter(query: BankQuery, patch: Partial<Omit<BankQuery, 'offset'>>): BankQuery {
  const next: BankQuery = { ...query, ...patch, offset: 0 };
  if ('topic' in patch && patch.topic !== query.topic) next.subtopic = undefined;
  if ('track' in patch && patch.track !== query.track) {
    next.topic = undefined;
    next.subtopic = undefined;
  }
  for (const k of Object.keys(next) as (keyof BankQuery)[])
    if (next[k] === undefined || next[k] === '') delete next[k];
  return next;
}

export const filtersActive = (q: BankQuery) =>
  Boolean(q.topic || q.subtopic || q.difficulty || q.type || q.q?.trim());

export function hostBankParams(query: BankQuery, limit = BANK_PAGE): Partial<HostBankQuery> {
  return {
    ...(query.topic ? { topic: query.topic } : {}),
    ...(query.subtopic ? { subtopic: query.subtopic } : {}),
    ...(query.difficulty ? { difficulty: query.difficulty } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.q?.trim() ? { q: query.q.trim() } : {}),
    limit,
    offset: query.offset,
  };
}

export type BankItem = {
  question: PublicQuizQuestion & { topicTitle: string };
  material: HostQuestionMaterial | null;
  status: HostBankStatus;
};

export type BankTopic = HostBankPage['topics'][number] & { also?: readonly Track[] };

export const topicsForTrack = (topics: readonly BankTopic[], track: Track | undefined) =>
  track ? topicsOf(topics, track) : [...topics];

export type BankView = {
  total: number;
  offset: number;
  limit: number;
  items: BankItem[];
  topics: BankTopic[];
  subtopics: string[];
};

export function fromHostPage(page: HostBankPage): BankView {
  return {
    total: page.total,
    offset: page.offset,
    limit: page.limit,
    topics: page.topics,
    subtopics: page.subtopics,
    items: page.items.map(({ status, ...material }) => ({
      question: material,
      material,
      status,
    })),
  };
}

export function searchPublicBank(
  banks: readonly QuizBank[],
  query: BankQuery,
  queued: readonly string[],
  limit = BANK_PAGE,
): BankView {
  const ordered = [...banks].sort(
    (a, b) => Number(a.topic.track !== 'quant') - Number(b.topic.track !== 'quant'),
  );
  const topics: BankTopic[] = ordered
    .filter((b) => b.items.length > 0)
    .map((b) => ({
      slug: b.topic.slug,
      title: b.topic.title,
      track: b.topic.track,
      also: b.topic.also,
      questionCount: b.items.length,
    }));
  const inTrack = query.track
    ? topicsOf(
        ordered.map((b) => b.topic),
        query.track,
      )
    : ordered.map((b) => b.topic);
  const searched = inTrack.flatMap((t) => ordered.filter((b) => b.topic.slug === t.slug));
  const text = query.q?.trim().toLowerCase() ?? '';
  const inQueue = new Set(queued);
  const all: BankItem[] = [];
  for (const b of searched) {
    if (query.topic && b.topic.slug !== query.topic) continue;
    for (const { question } of b.items) {
      if (query.subtopic && question.subtopic !== query.subtopic) continue;
      if (query.difficulty && question.difficulty !== query.difficulty) continue;
      if (query.type && question.type !== query.type) continue;
      if (
        text &&
        !question.prompt.toLowerCase().includes(text) &&
        !question.subtopic.toLowerCase().includes(text) &&
        !question.id.toLowerCase().includes(text)
      )
        continue;
      all.push({
        question: { ...question, topicTitle: b.topic.title },
        material: null,
        status: inQueue.has(question.id) ? 'queued' : 'available',
      });
    }
  }
  const subtopics = query.topic
    ? [
        ...new Set(
          banks.find((b) => b.topic.slug === query.topic)?.items.map((i) => i.question.subtopic) ??
            [],
        ),
      ].sort()
    : [];
  return {
    total: all.length,
    offset: query.offset,
    limit,
    items: all.slice(query.offset, query.offset + limit),
    topics,
    subtopics,
  };
}

/** What arrived in the chat while the bank covered it. */
export function missedLine(missed: readonly { name: string; text: string }[]): string | null {
  const last = missed.at(-1);
  if (!last) return null;
  if (missed.length === 1) return `${last.name}: ${last.text}`;
  const names = new Set(missed.map((m) => m.name));
  return `${names.size === 1 ? last.name : 'Chat'}: ${missed.length} new messages`;
}

export function pageLabel(v: Pick<BankView, 'total' | 'offset' | 'items'>): string {
  if (v.total === 0) return 'No questions';
  return `${v.offset + 1}–${v.offset + v.items.length} of ${v.total}`;
}

export type QueuedPick = Pick<
  BankItem['question'],
  'id' | 'topic' | 'topicTitle' | 'difficulty' | 'type' | 'prompt' | 'subtopic' | 'choices' | 'code'
>;
