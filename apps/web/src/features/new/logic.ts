import {
  COMPANY_INFO,
  COMPANY_SLUGS,
  type CompanySlug,
  companiesOf,
  type Difficulty,
  groupOfTag,
  groupTags,
  LANGUAGE_LABELS,
  LANGUAGES,
  type Language,
  PROBLEM_CATEGORIES,
  type ProblemCategory,
  type ProblemProgress,
  type ProblemStatus,
  type ProblemSummary,
  type Subtopic,
  subtopicLabel,
  TOPIC_GROUPS,
  type TopicGroup,
  topicGroup,
} from '@ipp/contracts';
import { storage } from '@/lib/storage';

export const ALL = 'all';
export type CategoryFilter = typeof ALL | ProblemCategory;
export type DifficultyFilter = typeof ALL | Difficulty;
export type StatusFilter = typeof ALL | ProblemStatus;
export type CompanyFilter = typeof ALL | CompanySlug;

export interface LibraryFilters {
  query: string;
  category: CategoryFilter;
  difficulty: DifficultyFilter;
  group: string;
  subtopic: string;
  showTopics: boolean;
  status?: StatusFilter;
  company?: CompanyFilter;
  includeSimilar?: boolean;
  showCompanies?: boolean;
}

export const NO_FILTERS: Omit<LibraryFilters, 'showTopics'> = {
  query: '',
  category: ALL,
  difficulty: ALL,
  group: ALL,
  subtopic: ALL,
  status: ALL,
  company: ALL,
  includeSimilar: false,
};

type ProgressMap = ReadonlyMap<string, ProblemStatus>;
const NO_PROGRESS: ProgressMap = new Map();

export const progressMap = (list: ProblemProgress | undefined): ProgressMap =>
  list ? new Map(list.map((p) => [p.slug, p.status])) : NO_PROGRESS;

export const statusOf = (progress: ProgressMap, slug: string): ProblemStatus =>
  progress.get(slug) ?? 'new';

/** How many problems the status filter would show for each status, the other filters applied. */
export function statusCounts(
  problems: readonly ProblemSummary[],
  f: LibraryFilters,
  progress: ProgressMap,
): Record<StatusFilter, number> {
  const rest = filterProblems(problems, { ...f, status: ALL }, progress);
  const counts: Record<StatusFilter, number> = {
    all: rest.length,
    new: 0,
    attempted: 0,
    solved: 0,
  };
  for (const p of rest) counts[statusOf(progress, p.slug)]++;
  return counts;
}

export const parseCategory = (v: string | null): CategoryFilter =>
  PROBLEM_CATEGORIES.includes(v as ProblemCategory) ? (v as ProblemCategory) : ALL;

export const parseDifficulty = (v: string | null): DifficultyFilter =>
  v === 'easy' || v === 'medium' || v === 'hard' ? v : ALL;

export const parseCompany = (v: string | null): CompanyFilter =>
  COMPANY_SLUGS.includes(v as CompanySlug) ? (v as CompanySlug) : ALL;

export const reportedCompanies = (p: ProblemSummary): ProblemSummary['companies'] =>
  p.companies.filter((c) => c.match === 'reported');

/** Whether the problem was reported at the company (not merely similar to one that was). */
const reportedAt = (p: ProblemSummary, company: CompanySlug): boolean =>
  p.companies.some((c) => c.company === company && c.match === 'reported');

function matchesCompany(
  p: ProblemSummary,
  company: CompanyFilter,
  includeSimilar: boolean,
): boolean {
  if (company === ALL) return true;
  return includeSimilar ? p.companies.some((c) => c.company === company) : reportedAt(p, company);
}

/**
 * The filtered list split for display: with a company and similar problems included, the problems
 * reported there come first and the similar ones after them; otherwise everything is `reported`.
 */
export function splitSimilar(
  problems: readonly ProblemSummary[],
  f: Pick<LibraryFilters, 'company' | 'includeSimilar'>,
): { reported: ProblemSummary[]; similar: ProblemSummary[] } {
  const company = f.company ?? ALL;
  if (company === ALL || !f.includeSimilar) return { reported: [...problems], similar: [] };
  return {
    reported: problems.filter((p) => reportedAt(p, company)),
    similar: problems.filter((p) => !reportedAt(p, company)),
  };
}

function matchesTopic(p: ProblemSummary, group: string, subtopic: string): boolean {
  if (group === ALL) return true;
  const g = topicGroup(group);
  if (!g) return true;
  if (subtopic !== ALL) return p.tags.includes(subtopic);
  const tags = groupTags(g);
  return p.tags.some((t) => tags.includes(t));
}

function matchesQuery(
  p: ProblemSummary,
  text: string,
  showTopics: boolean,
  showCompanies: boolean,
): boolean {
  if (!text) return true;
  if (p.title.toLowerCase().includes(text)) return true;
  if (
    showCompanies &&
    reportedCompanies(p).some((c) => {
      const info = COMPANY_INFO[c.company];
      return info.name.toLowerCase().includes(text) || info.short.toLowerCase().includes(text);
    })
  )
    return true;
  if (!showTopics) return false;
  const slug = text.replace(/\s+/g, '-');
  return p.tags.some(
    (t) => t.includes(slug) || subtopicLabel(t)?.toLowerCase().includes(text) === true,
  );
}

export function filterProblems(
  problems: readonly ProblemSummary[],
  f: LibraryFilters,
  progress: ProgressMap = NO_PROGRESS,
): ProblemSummary[] {
  const text = f.query.trim().toLowerCase();
  const status = f.status ?? ALL;
  return problems.filter(
    (p) =>
      (f.category === ALL || p.category === f.category) &&
      (f.difficulty === ALL || p.difficulty === f.difficulty) &&
      (status === ALL || statusOf(progress, p.slug) === status) &&
      matchesCompany(p, f.company ?? ALL, f.includeSimilar ?? false) &&
      matchesTopic(p, f.group, f.subtopic) &&
      matchesQuery(p, text, f.showTopics, f.showCompanies ?? true),
  );
}

/** How many problems each category tab would show with the other filters applied. */
export function categoryCounts(
  problems: readonly ProblemSummary[],
  f: LibraryFilters,
  progress: ProgressMap = NO_PROGRESS,
): Record<CategoryFilter, number> {
  const rest = filterProblems(problems, { ...f, category: ALL }, progress);
  const counts = { all: rest.length } as Record<CategoryFilter, number>;
  for (const c of PROBLEM_CATEGORIES) counts[c] = rest.filter((p) => p.category === c).length;
  return counts;
}

export function groupOptions(problems: readonly ProblemSummary[]): TopicGroup[] {
  const used = new Set(problems.flatMap((p) => p.tags.map((t) => groupOfTag(t)?.slug)));
  return TOPIC_GROUPS.filter((g) => used.has(g.slug));
}

export const companyOptions = (problems: readonly ProblemSummary[]): CompanySlug[] =>
  companiesOf(problems.map((p) => ({ companies: reportedCompanies(p) })));

export function subtopicOptions(problems: readonly ProblemSummary[], group: string): Subtopic[] {
  const g = topicGroup(group);
  if (!g) return [];
  const used = new Set(problems.flatMap((p) => p.tags));
  return g.subtopics.filter((s) => used.has(s.tag));
}

export function pickRandom(
  candidates: readonly ProblemSummary[],
  current?: string | null,
  random: () => number = Math.random,
): ProblemSummary | undefined {
  const pool = candidates.length > 1 ? candidates.filter((p) => p.slug !== current) : candidates;
  return pool[Math.floor(random() * pool.length)] ?? pool[0];
}

const isLanguageRestricted = (p: Pick<ProblemSummary, 'languages'>): boolean =>
  LANGUAGES.some((l) => !p.languages.includes(l));

export function restrictionLabel(p: Pick<ProblemSummary, 'languages'>): string | null {
  if (!isLanguageRestricted(p)) return null;
  return `${p.languages.map((l) => LANGUAGE_LABELS[l]).join(' or ')} only`;
}

/**
 * The language the interview starts in: the user's preference when the problem offers it,
 * otherwise the problem's first language. The saved preference itself is left alone.
 */
export function effectiveLanguage(
  preferred: Language,
  problem: Pick<ProblemSummary, 'languages'> | undefined,
): Language {
  if (!problem || problem.languages.includes(preferred)) return preferred;
  return problem.languages[0] ?? preferred;
}

export function languageNote(
  preferred: Language,
  problem: Pick<ProblemSummary, 'title' | 'languages'> | undefined,
): string | null {
  if (!problem || !isLanguageRestricted(problem)) return null;
  const offered = problem.languages.map((l) => LANGUAGE_LABELS[l]).join(' or ');
  const why = `${problem.title} can only be solved in ${offered}`;
  return problem.languages.includes(preferred)
    ? `${why}.`
    : `${why}, so this interview uses ${LANGUAGE_LABELS[effectiveLanguage(preferred, problem)]} (your usual ${LANGUAGE_LABELS[preferred]} is kept for other problems).`;
}

export const randomPool = (problems: readonly ProblemSummary[], language: Language) =>
  problems.filter((p) => p.languages.includes(language));

const SHOW_TOPICS_KEY = 'ipp:library-show-topics';
export const loadShowTopics = (): boolean => storage.get<unknown>(SHOW_TOPICS_KEY, false) === true;
export const saveShowTopics = (v: boolean) => storage.set(SHOW_TOPICS_KEY, v);

const SHOW_COMPANIES_KEY = 'ipp:library-show-companies';
export const loadShowCompanies = (): boolean =>
  storage.get<unknown>(SHOW_COMPANIES_KEY, true) !== false;
export const saveShowCompanies = (v: boolean) => storage.set(SHOW_COMPANIES_KEY, v);
