import type {
  AnswerFeedback,
  CompanySlug,
  PublicQuizQuestion,
  QuizBank,
  QuizBankItem,
  QuizQuestionStatus,
} from '@ipp/contracts';
import {
  COMPANY_SLUGS,
  companiesOf,
  companyHasWord,
  QUIZ_SEARCH_MAX_CHARS,
  searchWords,
} from '@ipp/contracts';
import { outcomeOf } from './logic';

export type DifficultyFilter = 'all' | PublicQuizQuestion['difficulty'];
export type TypeFilter = 'all' | PublicQuizQuestion['type'];
/** new = never answered; missed = latest answer not fully correct (or waiting for a self-grade). */
export type StatusFilter = 'all' | 'new' | 'missed' | 'correct';

export type CompanyFilter = 'all' | CompanySlug;

export interface BankFilters {
  difficulty: DifficultyFilter;
  type: TypeFilter;
  company: CompanyFilter;
  status: StatusFilter;
  starred: boolean;
  /** The words searched for, as `matchesQuery` reads them. */
  q: string;
}

export const SEARCH_PARAM = 'q';

export const DEFAULT_FILTERS: BankFilters = {
  difficulty: 'all',
  type: 'all',
  company: 'all',
  status: 'all',
  starred: false,
  q: '',
};

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
const TYPES = ['single', 'multiple', 'output', 'short', 'numeric'] as const;
const STATUSES = ['new', 'missed', 'correct'] as const;

const oneOf = <T extends string>(xs: readonly T[], v: string | null): T | 'all' =>
  v !== null && (xs as readonly string[]).includes(v) ? (v as T) : 'all';

export function parseFilters(params: Pick<URLSearchParams, 'get'>): BankFilters {
  return {
    difficulty: oneOf(DIFFICULTIES, params.get('difficulty')),
    type: oneOf(TYPES, params.get('type')),
    company: oneOf(COMPANY_SLUGS, params.get('company')),
    status: oneOf(STATUSES, params.get('status')),
    starred: params.get('starred') === '1',
    q: (params.get(SEARCH_PARAM) ?? '').trim().slice(0, QUIZ_SEARCH_MAX_CHARS),
  };
}

export function bankSearch(
  filters: BankFilters,
  question: string | null,
  subtopic: string | null = null,
): string {
  const p = new URLSearchParams();
  if (filters.q) p.set(SEARCH_PARAM, filters.q);
  if (filters.status !== 'all') p.set('status', filters.status);
  if (filters.starred) p.set('starred', '1');
  if (filters.difficulty !== 'all') p.set('difficulty', filters.difficulty);
  if (filters.type !== 'all') p.set('type', filters.type);
  if (filters.company !== 'all') p.set('company', filters.company);
  if (question) p.set('question', question);
  else if (subtopic) p.set('subtopic', subtopic);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function bankHref(
  topic: string,
  filters = DEFAULT_FILTERS,
  question: string | null = null,
  subtopic: string | null = null,
) {
  return `/quiz/topics/${encodeURIComponent(topic)}${bankSearch(filters, question, subtopic)}`;
}

export const questionHref = (topic: string, id: string) => bankHref(topic, DEFAULT_FILTERS, id);

export const STATUS_LABEL: Record<QuizQuestionStatus, string> = {
  unanswered: 'Not answered',
  correct: 'Correct',
  partial: 'Partly correct',
  incorrect: 'Incorrect',
  pending: 'Waiting for your self-grade',
};

function statusGroup(s: QuizQuestionStatus): Exclude<StatusFilter, 'all'> {
  if (s === 'unanswered') return 'new';
  return s === 'correct' ? 'correct' : 'missed';
}

export function matches(item: QuizBankItem, f: Omit<BankFilters, 'q' | 'starred'>): boolean {
  const q = item.question;
  return (
    (f.difficulty === 'all' || q.difficulty === f.difficulty) &&
    (f.type === 'all' || q.type === f.type) &&
    (f.company === 'all' || q.companies.some((c) => c.company === f.company)) &&
    (f.status === 'all' || statusGroup(item.status) === f.status)
  );
}

/** The chosen company stays on the list in a topic that has none of its questions. */
export function companyOptions(items: readonly QuizBankItem[], chosen: CompanyFilter) {
  const used = companiesOf(items.map((i) => i.question));
  return COMPANY_SLUGS.filter((c) => c === chosen || used.includes(c));
}

export function normalizeQuery(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** A subtopic's name finds all of its questions. */
export function matchesQuery(item: QuizBankItem, query: string): boolean {
  const words = searchWords(query);
  if (words.length === 0) return true;
  const q = item.question;
  const text = [q.subtopic, q.prompt, q.code?.source ?? '', ...(q.choices ?? []).map((c) => c.text)]
    .join('\n')
    .toLowerCase();
  return words.every(
    (w) => text.includes(w) || q.companies.some((c) => companyHasWord(c.company, w)),
  );
}

export function filterItems(
  items: QuizBankItem[],
  f: Omit<BankFilters, 'starred'>,
  keep: ReadonlySet<string> = new Set(),
  only?: ReadonlySet<string>,
): QuizBankItem[] {
  return items.filter(
    (i) =>
      keep.has(i.question.id) ||
      ((!only || only.has(i.question.id)) && matches(i, f) && matchesQuery(i, f.q)),
  );
}

interface SubtopicGroup {
  subtopic: string;
  items: QuizBankItem[];
}

function groupBySubtopic(items: QuizBankItem[]): SubtopicGroup[] {
  const groups: SubtopicGroup[] = [];
  for (const i of items) {
    const last = groups.at(-1);
    if (last && last.subtopic === i.question.subtopic) last.items.push(i);
    else groups.push({ subtopic: i.question.subtopic, items: [i] });
  }
  return groups;
}

export interface StatusCounts {
  total: number;
  new: number;
  missed: number;
  correct: number;
}

export function statusCounts(items: QuizBankItem[]): StatusCounts {
  const c: StatusCounts = { total: items.length, new: 0, missed: 0, correct: 0 };
  for (const i of items) c[statusGroup(i.status)]++;
  return c;
}

export interface SubtopicSummary {
  subtopic: string;
  items: QuizBankItem[];
  overall: StatusCounts;
}

export function summariseSubtopics(all: QuizBankItem[], list: QuizBankItem[]): SubtopicSummary[] {
  const bySubtopic = new Map<string, QuizBankItem[]>();
  for (const i of all) {
    const of = bySubtopic.get(i.question.subtopic);
    if (of) of.push(i);
    else bySubtopic.set(i.question.subtopic, [i]);
  }
  return groupBySubtopic(list).map((g) => ({
    ...g,
    overall: statusCounts(bySubtopic.get(g.subtopic) ?? g.items),
  }));
}

export function subtopicNeighbours<G extends SubtopicGroup>(
  groups: G[],
  subtopic: string | null,
): { index: number; prev: G | null; next: G | null } {
  const index = subtopic === null ? -1 : groups.findIndex((g) => g.subtopic === subtopic);
  return {
    index,
    prev: index > 0 ? (groups[index - 1] ?? null) : null,
    next: index === -1 ? null : (groups[index + 1] ?? null),
  };
}

export function entryQuestion(items: QuizBankItem[]): string | null {
  return nextToPractise(items, null) ?? items[0]?.question.id ?? null;
}

export function neighbours(
  list: QuizBankItem[],
  id: string | null,
): { index: number; prev: string | null; next: string | null } {
  const index = id === null ? -1 : list.findIndex((i) => i.question.id === id);
  return {
    index,
    prev: index > 0 ? (list[index - 1]?.question.id ?? null) : null,
    next: index === -1 ? (list[0]?.question.id ?? null) : (list[index + 1]?.question.id ?? null),
  };
}

export function nextToPractise(list: QuizBankItem[], id: string | null): string | null {
  const start = id === null ? -1 : list.findIndex((i) => i.question.id === id);
  for (let k = 1; k <= list.length; k++) {
    const item = list[(start + k + list.length) % list.length];
    if (item && item.question.id !== id && item.status !== 'correct') return item.question.id;
  }
  return null;
}

function statusFromFeedback(f: AnswerFeedback): QuizQuestionStatus {
  return outcomeOf(f) ?? 'unanswered';
}

export function itemWithFeedback(
  item: QuizBankItem,
  f: AnswerFeedback,
  at = new Date().toISOString(),
): QuizBankItem {
  return {
    ...item,
    status: statusFromFeedback(f),
    score: f.needsSelfGrade ? null : f.score,
    answeredAt: at,
  };
}

export function bankWithFeedback(bank: QuizBank, f: AnswerFeedback, at?: string): QuizBank {
  return {
    ...bank,
    items: bank.items.map((i) => (i.question.id === f.questionId ? itemWithFeedback(i, f, at) : i)),
  };
}
