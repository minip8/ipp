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
  /** Only these, such as the starred ones. */
  only?: ReadonlySet<string>;
}

export const SORTS = ['title', 'difficulty', 'recent'] as const;
export type ProblemSort = (typeof SORTS)[number];

/** What the library's address holds. `sort` null: the order remembered on this device. */
export interface LibraryAddress
  extends Required<Omit<LibraryFilters, 'showTopics' | 'showCompanies' | 'only'>> {
  starred: boolean;
  sort: ProblemSort | null;
}

export const NO_FILTERS: Omit<LibraryAddress, 'sort'> = {
  query: '',
  category: ALL,
  difficulty: ALL,
  group: ALL,
  subtopic: ALL,
  status: ALL,
  company: ALL,
  includeSimilar: false,
  starred: false,
};

type ProgressMap = ReadonlyMap<string, ProblemStatus>;
const NO_PROGRESS: ProgressMap = new Map();

export const progressMap = (list: ProblemProgress | undefined): ProgressMap =>
  list ? new Map(list.map((p) => [p.slug, p.status])) : NO_PROGRESS;

export const statusOf = (progress: ProgressMap, slug: string): ProblemStatus =>
  progress.get(slug) ?? 'new';

/** When each problem was last worked on, as ISO dates. */
export const activityMap = (list: ProblemProgress | undefined): ReadonlyMap<string, string> =>
  new Map((list ?? []).map((p) => [p.slug, p.lastActivityAt]));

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

const parseStatus = (v: string | null): StatusFilter =>
  v === 'new' || v === 'attempted' || v === 'solved' ? v : ALL;

const parseSort = (v: unknown): ProblemSort | null => SORTS.find((s) => s === v) ?? null;

export const QUERY_MAX = 100;

/** The parameters `libraryParams` writes. The page keeps its own (`view`, `problem`) beside them. */
const LIBRARY_PARAMS = [
  'q',
  'category',
  'difficulty',
  'group',
  'tag',
  'status',
  'company',
  'similar',
  'starred',
  'sort',
] as const;

export function parseLibrary(params: Pick<URLSearchParams, 'get'>): LibraryAddress {
  const group = topicGroup(params.get('group') ?? '');
  const tag = params.get('tag');
  return {
    query: (params.get('q') ?? '').slice(0, QUERY_MAX),
    category: parseCategory(params.get('category')),
    difficulty: parseDifficulty(params.get('difficulty')),
    group: group?.slug ?? ALL,
    subtopic: group?.subtopics.find((s) => s.tag === tag)?.tag ?? ALL,
    status: parseStatus(params.get('status')),
    company: parseCompany(params.get('company')),
    includeSimilar: params.get('similar') === '1',
    starred: params.get('starred') === '1',
    sort: parseSort(params.get('sort')),
  };
}

/** The address as parameters, what is at its default left out. */
export function libraryParams(a: Partial<LibraryAddress>): URLSearchParams {
  const q = new URLSearchParams();
  const put = (key: (typeof LIBRARY_PARAMS)[number], value: string | null | undefined) => {
    if (value && value !== ALL) q.set(key, value);
  };
  // Not `put`: "all" is a search like any other.
  if (a.query) q.set('q', a.query);
  put('category', a.category);
  put('difficulty', a.difficulty);
  put('group', a.group);
  put('tag', a.subtopic);
  put('status', a.status);
  put('company', a.company);
  put('similar', a.includeSimilar ? '1' : null);
  put('starred', a.starred ? '1' : null);
  put('sort', a.sort);
  return q;
}

/** `search` with the library's own parameters replaced by those of `a`. */
export function withLibrary(search: string, a: LibraryAddress): string {
  const q = new URLSearchParams(search);
  for (const key of LIBRARY_PARAMS) q.delete(key);
  for (const [key, value] of libraryParams(a)) q.set(key, value);
  return q.toString();
}

export const sameAddress = (a: LibraryAddress, b: LibraryAddress): boolean =>
  libraryParams(a).toString() === libraryParams(b).toString();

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

/** The words of a search or a title: case, hyphens and punctuation do not matter. */
const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

function matchesQuery(
  p: ProblemSummary,
  words: readonly string[],
  showTopics: boolean,
  showCompanies: boolean,
): boolean {
  if (words.length === 0) return true;
  const text = [p.title, p.slug];
  if (showCompanies)
    for (const c of reportedCompanies(p))
      text.push(COMPANY_INFO[c.company].name, COMPANY_INFO[c.company].short);
  if (showTopics) for (const t of p.tags) text.push(t, subtopicLabel(t) ?? '');
  const own = wordsOf(text.join(' ')).join(' ');
  return words.every((w) => own.includes(w));
}

/**
 * The topic a search names. Problems are not found by a topic nobody asked to see, as that gives
 * the approach away, so the library offers its topic filter instead.
 */
export function topicForQuery(
  query: string,
  groups: readonly TopicGroup[],
): { group: string; subtopic: string; label: string } | null {
  const words = wordsOf(query);
  if (words.length === 0) return null;
  const names = (label: string) => {
    const own = wordsOf(label);
    return words.every((w) => own.some((o) => o.startsWith(w)));
  };
  for (const g of groups)
    if (names(g.label) || names(g.slug)) return { group: g.slug, subtopic: ALL, label: g.label };
  for (const g of groups)
    for (const s of g.subtopics)
      if (names(s.label) || names(s.tag)) return { group: g.slug, subtopic: s.tag, label: s.label };
  return null;
}

export function filterProblems(
  problems: readonly ProblemSummary[],
  f: LibraryFilters,
  progress: ProgressMap = NO_PROGRESS,
): ProblemSummary[] {
  const words = wordsOf(f.query);
  const status = f.status ?? ALL;
  return problems.filter(
    (p) =>
      (f.category === ALL || p.category === f.category) &&
      (f.difficulty === ALL || p.difficulty === f.difficulty) &&
      (!f.only || f.only.has(p.slug)) &&
      (status === ALL || statusOf(progress, p.slug) === status) &&
      matchesCompany(p, f.company ?? ALL, f.includeSimilar ?? false) &&
      matchesTopic(p, f.group, f.subtopic) &&
      matchesQuery(p, words, f.showTopics, f.showCompanies ?? true),
  );
}

const DIFFICULTY_ORDER: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

/** `problems` come by title, which settles what the sort leaves equal. */
export function sortProblems(
  problems: readonly ProblemSummary[],
  sort: ProblemSort,
  activity: ReadonlyMap<string, string>,
): ProblemSummary[] {
  if (sort === 'difficulty')
    return [...problems].sort(
      (a, b) => DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty],
    );
  if (sort === 'recent') {
    const last = (p: ProblemSummary) => activity.get(p.slug) ?? '';
    return [...problems].sort((a, b) => last(b).localeCompare(last(a)));
  }
  return [...problems];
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

/** A random problem to practise: one not solved yet while there is one. */
export function pickToPractise(
  candidates: readonly ProblemSummary[],
  progress: ProgressMap,
  current?: string | null,
  random?: () => number,
): ProblemSummary | undefined {
  const unsolved = candidates.filter((p) => statusOf(progress, p.slug) !== 'solved');
  return pickRandom(unsolved.length > 0 ? unsolved : candidates, current, random);
}

/**
 * The unsolved problem after `slug` in the list the user came from, going round at its end.
 * Working on a problem can take it out of a list filtered by status or star, so its own place is kept.
 * Without a list, or from a problem that is not in it, the list is the problem's category.
 */
export function nextProblem(
  library: readonly ProblemSummary[],
  slug: string,
  progress: ProgressMap,
  list: {
    filters: LibraryFilters;
    sort: ProblemSort;
    activity: ReadonlyMap<string, string>;
  } | null,
): ProblemSummary | null {
  const current = library.find((p) => p.slug === slug);
  if (!current) return null;
  const inList =
    list !== null &&
    filterProblems([current], { ...list.filters, status: ALL, only: undefined }).length > 0;
  let problems: ProblemSummary[];
  if (inList) {
    const listed = new Set(filterProblems(library, list.filters, progress));
    const { reported, similar } = splitSimilar(
      sortProblems(
        library.filter((p) => p === current || listed.has(p)),
        list.sort,
        list.activity,
      ),
      list.filters,
    );
    problems = [...reported, ...similar];
  } else problems = library.filter((p) => p.category === current.category);
  const at = problems.indexOf(current);
  const after = [...problems.slice(at + 1), ...problems.slice(0, at)];
  return after.find((p) => statusOf(progress, p.slug) !== 'solved') ?? null;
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

const SORT_KEY = 'ipp:library-sort';
export const loadSort = (): ProblemSort =>
  parseSort(storage.get<unknown>(SORT_KEY, null)) ?? 'title';
export const saveSort = (v: ProblemSort) => storage.set(SORT_KEY, v);

const LIST_KEY = 'ipp:library-list';

/** The list the library last showed in this tab, for the problem pages opened from it. */
export const saveLibraryList = (a: LibraryAddress) => {
  try {
    window.sessionStorage.setItem(LIST_KEY, libraryParams(a).toString());
  } catch {}
};
export function loadLibraryList(): LibraryAddress | null {
  try {
    const raw = window.sessionStorage.getItem(LIST_KEY);
    return raw === null ? null : parseLibrary(new URLSearchParams(raw));
  } catch {
    return null;
  }
}
