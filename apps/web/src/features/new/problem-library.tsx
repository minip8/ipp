'use client';
import {
  CATEGORY_INFO,
  COMPANY_INFO,
  companyTagLabel,
  PROBLEM_CATEGORIES,
  type ProblemStatus,
  type ProblemSummary,
} from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { ListFilterIcon, SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  type ComponentProps,
  type ReactNode,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DifficultyBadge, LANG_LABEL } from '@/components/domain';
import { Markdown } from '@/components/markdown';
import { EmptyState, ErrorState } from '@/components/states';
import { PROBLEM_STATUS_LABEL, ProblemStatusIcon } from '@/components/status-icon';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu';
import { Segmented } from '@/components/ui/segmented';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StarredFilter, StarredIcon } from '@/features/marks/star-button';
import { useMarks } from '@/features/marks/use-marks';
import { api } from '@/lib/api';
import { humanize } from '@/lib/format';
import { hasNothingToShow, qk, useProblemProgress } from '@/lib/queries';
import { problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import {
  ALL,
  activityMap,
  type CategoryFilter,
  type CompanyFilter,
  categoryCounts,
  companyOptions,
  type DifficultyFilter,
  filterProblems,
  groupOptions,
  type LibraryAddress,
  type LibraryFilters,
  loadShowCompanies,
  loadShowTopics,
  loadSort,
  NO_FILTERS,
  type ProblemSort,
  parseLibrary,
  progressMap,
  QUERY_MAX,
  reportedCompanies,
  restrictionLabel,
  SORTS,
  type StatusFilter,
  sameAddress,
  saveLibraryList,
  saveShowCompanies,
  saveShowTopics,
  saveSort,
  sortProblems,
  splitSimilar,
  statusCounts,
  statusOf,
  subtopicOptions,
  topicForQuery,
  withLibrary,
} from './logic';

const TOUCH_SEGMENTS = 'max-sm:[&>*]:h-9';

const CATEGORY_TABS: { value: CategoryFilter; label: string }[] = [
  { value: ALL, label: 'All' },
  ...PROBLEM_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_INFO[c].short })),
];

/**
 * The library's filters, order and rows. With `inAddress` the page's address holds the filters:
 * they are written to it as they change, and followed when a link or Back changes it. Without it
 * the address only sets where they start, as the library is then part of another page.
 */
export function useProblemLibrary({ inAddress = false }: { inAddress?: boolean } = {}) {
  const params = useSearchParams();
  const [address, setAddress] = useState<LibraryAddress>(() => parseLibrary(params));
  const [showTopics, setShowTopics] = useState(false);
  const [showCompanies, setShowCompanies] = useState(true);
  const [storedSort, setStoredSort] = useState<ProblemSort | null>(null);
  useEffect(() => {
    setShowTopics(loadShowTopics());
    setShowCompanies(loadShowCompanies());
    setStoredSort(loadSort());
  }, []);

  const change = (patch: Partial<LibraryAddress>) => {
    const next = { ...address, ...patch };
    setAddress(next);
    if (!inAddress) return;
    // Refused by some browsers when called very often; the next change writes it all again.
    try {
      window.history.replaceState(null, '', `?${withLibrary(window.location.search, next)}`);
    } catch {}
  };
  // `params` follows the address late, so while someone types it is behind what they typed: it
  // only says that something changed, and the address itself says what to.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    if (!inAddress) return;
    const now = parseLibrary(new URLSearchParams(window.location.search));
    setAddress((a) => (sameAddress(a, now) ? a : now));
  }, [inAddress, params]);
  useEffect(() => {
    if (inAddress) saveLibraryList(address);
  }, [inAddress, address]);

  const { query, category, difficulty, group, subtopic, company, includeSimilar } = address;
  const marks = useMarks('problem', inAddress);
  const only = address.starred ? marks.starred : undefined;
  const deferredQuery = useDeferredValue(query);
  const problems = useQuery({ queryKey: qk.problems({}), queryFn: () => api.problems() });
  const library = useMemo(() => problems.data ?? [], [problems.data]);
  const progressQuery = useProblemProgress();
  const known = progressQuery.data !== undefined;
  const progress = useMemo(() => progressMap(progressQuery.data), [progressQuery.data]);
  const activity = useMemo(() => activityMap(progressQuery.data), [progressQuery.data]);
  // Without the progress there is no telling which problems these are.
  const status = known || progressQuery.isLoading ? address.status : ALL;
  const wanted = address.sort ?? storedSort ?? 'title';
  const sort: ProblemSort =
    wanted === 'recent' && !known && !progressQuery.isLoading ? 'title' : wanted;
  const loading =
    problems.isPending ||
    (address.starred && marks.query.isLoading) ||
    (progressQuery.isLoading && (status !== ALL || sort === 'recent'));

  const filters = useMemo<LibraryFilters>(
    () => ({
      query: deferredQuery,
      category,
      difficulty,
      group,
      subtopic,
      showTopics,
      status,
      company,
      includeSimilar,
      showCompanies,
      only,
    }),
    [
      deferredQuery,
      category,
      difficulty,
      group,
      subtopic,
      showTopics,
      status,
      company,
      includeSimilar,
      showCompanies,
      only,
    ],
  );
  const sorted = useMemo(() => sortProblems(library, sort, activity), [library, sort, activity]);
  const filtered = useMemo(
    () => (loading ? [] : filterProblems(sorted, filters, progress)),
    [loading, sorted, filters, progress],
  );
  const sections = useMemo(() => splitSimilar(filtered, filters), [filtered, filters]);
  const counts = useMemo(
    () => categoryCounts(library, filters, progress),
    [library, filters, progress],
  );
  const byStatus = useMemo(
    () => statusCounts(library, filters, progress),
    [library, filters, progress],
  );
  const starredCount = useMemo(
    () => filterProblems(library, { ...filters, only: marks.starred }, progress).length,
    [library, filters, marks.starred, progress],
  );
  const groups = useMemo(() => groupOptions(library), [library]);
  const subtopics = useMemo(() => subtopicOptions(library, group), [library, group]);
  const companies = useMemo(() => companyOptions(library), [library]);

  const filtersActive =
    query !== '' ||
    category !== ALL ||
    difficulty !== ALL ||
    group !== ALL ||
    subtopic !== ALL ||
    status !== ALL ||
    only !== undefined ||
    company !== ALL;
  const toggleTopics = (on: boolean) => {
    setShowTopics(on);
    saveShowTopics(on);
  };
  const toggleCompanies = (on: boolean) => {
    setShowCompanies(on);
    saveShowCompanies(on);
  };
  const statusFor = (slug: string): ProblemStatus | null =>
    known ? statusOf(progress, slug) : null;

  return {
    problems,
    loading,
    /** The rows are there, in the order they will stay in. */
    settled: !loading && storedSort !== null,
    library,
    filtered,
    sections,
    counts,
    byStatus,
    /** Undefined where they are not asked for or could not be loaded. */
    starred: marks.starred,
    starredCount,
    onlyStarred: only !== undefined,
    setOnlyStarred: (starred: boolean) => change({ starred }),
    groups,
    subtopics,
    companies,
    known,
    progress,
    statusFor,
    filtersActive,
    clearFilters: () => change(NO_FILTERS),
    toggleTopics,
    toggleCompanies,
    query,
    setQuery: (query: string) => change({ query: query.slice(0, QUERY_MAX) }),
    category,
    setCategory: (category: CategoryFilter) => change({ category }),
    difficulty,
    setDifficulty: (difficulty: DifficultyFilter) => change({ difficulty }),
    group,
    setGroup: (group: string) => change({ group, subtopic: ALL }),
    subtopic,
    setSubtopic: (subtopic: string) => change({ subtopic }),
    showTopic: (group: string, subtopic: string) => change({ query: '', group, subtopic }),
    status,
    setStatus: (status: StatusFilter) => change({ status }),
    company,
    setCompany: (company: CompanyFilter) => change({ company }),
    includeSimilar,
    setIncludeSimilar: (includeSimilar: boolean) => change({ includeSimilar }),
    sort,
    setSort: (sort: ProblemSort) => {
      saveSort(sort);
      setStoredSort(sort);
      change({ sort: sort === 'title' ? null : sort });
    },
    showTopics,
    showCompanies,
  };
}

type ProblemLibraryState = ReturnType<typeof useProblemLibrary>;

function ProblemRow({
  p,
  status,
  starred,
  selected,
  onSelect,
  link,
  showCategory,
  showTopics,
  showCompanies,
}: {
  p: ProblemSummary;
  status: ProblemStatus | null;
  starred: boolean;
  selected: boolean;
  onSelect: () => void;
  link: LibraryLinks | undefined;
  showCategory: boolean;
  showTopics: boolean;
  showCompanies: boolean;
}) {
  const details = [
    ...(showCategory ? [CATEGORY_INFO[p.category].short] : []),
    ...(showCompanies ? reportedCompanies(p).map(companyTagLabel) : []),
    ...(showTopics ? p.tags.map(humanize) : []),
  ];
  const className = cn(
    'flex w-full items-center gap-3 border-l-2 px-4 py-2.5 text-left transition-colors focus-visible:outline-offset-[-2px] max-sm:py-3',
    selected ? 'border-l-accent bg-accent-soft/50' : 'border-l-transparent hover:bg-surface-2',
  );
  const content = (
    <>
      {status && <ProblemStatusIcon status={status} className="shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{p.title}</span>
        {status && <span className="sr-only">. {PROBLEM_STATUS_LABEL[status]}.</span>}
        {details.length > 0 && (
          <span className="mt-0.5 block truncate text-xs text-fg-muted">{details.join(' · ')}</span>
        )}
      </span>
      {starred && <StarredIcon />}
      <RestrictionBadge p={p} />
      <DifficultyBadge difficulty={p.difficulty} />
    </>
  );
  if (!link)
    return (
      <li>
        <button type="button" onClick={onSelect} aria-pressed={selected} className={className}>
          {content}
        </button>
      </li>
    );
  return (
    <li>
      <Link
        id={rowId(p.slug)}
        href={problemHref(p.slug)}
        prefetch={false}
        aria-current={selected ? 'true' : undefined}
        className={className}
        onClick={(e) => {
          // With a modifier the browser opens the problem's page beside this one.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          onSelect();
        }}
      >
        {content}
      </Link>
      {selected && (
        <SkipLink onClick={link.toCard} className="mx-4 my-2">
          Go to the chosen problem
        </SkipLink>
      )}
    </li>
  );
}

/** A way past the list for the keyboard, out of sight until it has the focus. */
export function SkipLink({ className, ...props }: ComponentProps<typeof Button>) {
  return <Button size="sm" className={cn('not-focus-visible:sr-only', className)} {...props} />;
}

const rowId = (slug: string) => `library-${slug}`;
export const libraryRow = (slug: string) => document.getElementById(rowId(slug));

/** "Solved" or "Attempted" beside the chosen problem; nothing for one never tried. */
export function StatusNote({ status }: { status: ProblemStatus | null }) {
  if (!status || status === 'new') return null;
  return (
    <span
      data-testid="selected-problem-status"
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap',
        status === 'solved' ? 'text-ok-text' : 'text-warn-text',
      )}
    >
      <ProblemStatusIcon status={status} className="size-3.5" />
      {status === 'solved' ? 'Solved' : 'Attempted'}
    </span>
  );
}

/** "C++ only" on problems that cannot be solved in every language; nothing otherwise. */
export function RestrictionBadge({ p }: { p: ProblemSummary }) {
  const label = restrictionLabel(p);
  if (!label) return null;
  return (
    <span
      data-testid="language-restriction"
      title={`This problem can only be solved in ${p.languages.map((l) => LANG_LABEL[l]).join(' or ')}`}
      className="inline-flex h-5 shrink-0 items-center rounded-[4px] border border-border px-1.5 text-2xs font-medium whitespace-nowrap text-fg-muted"
    >
      {label}
    </span>
  );
}

export function ProblemPreview({
  slug,
  unavailable,
  whole = false,
}: {
  slug: string;
  unavailable: string;
  /** The statement to its end; otherwise its beginning. */
  whole?: boolean;
}) {
  const q = useQuery({ queryKey: qk.problem(slug), queryFn: () => api.problem(slug) });
  if (q.isPending)
    return (
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  if (hasNothingToShow(q)) return <p className="text-sm text-fg-muted">{unavailable}</p>;
  if (whole) return <Markdown className="text-sm">{q.data.statement}</Markdown>;
  return (
    <div className="relative max-h-56 overflow-hidden">
      <Markdown className="text-sm">{q.data.statement}</Markdown>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent" />
    </div>
  );
}

function DisplayMenu({ lib }: { lib: ProblemLibraryState }) {
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" aria-label="Display options" className="max-sm:size-10 max-sm:px-0">
          <SlidersHorizontalIcon />
          <span className="max-sm:sr-only">Display</span>
        </Button>
      </MenuTrigger>
      <MenuContent align="end" className="w-64">
        <MenuLabel>Show on each problem</MenuLabel>
        <MenuCheckboxItem
          checked={lib.showTopics}
          onCheckedChange={(v) => lib.toggleTopics(v === true)}
          onSelect={(e) => e.preventDefault()}
        >
          Topics
        </MenuCheckboxItem>
        <MenuCheckboxItem
          checked={lib.showCompanies}
          onCheckedChange={(v) => lib.toggleCompanies(v === true)}
          onSelect={(e) => e.preventDefault()}
        >
          Companies
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuLabel>Sort by</MenuLabel>
        <MenuRadioGroup
          value={lib.sort}
          onValueChange={(v) => lib.setSort(SORTS.find((s) => s === v) ?? 'title')}
        >
          {SORTS.filter((s) => s !== 'recent' || lib.known).map((s) => (
            <MenuRadioItem key={s} value={s} onSelect={(e) => e.preventDefault()}>
              {SORT_LABEL[s]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

/** Rows that are links to the problems' pages. A plain click still only chooses the problem. */
interface LibraryLinks {
  /** Moves the keyboard on to the chosen problem's card. */
  toCard: () => void;
}

const SORT_LABEL: Record<ProblemSort, string> = {
  title: 'Title',
  difficulty: 'Difficulty',
  recent: 'Last worked on',
};

export function ProblemLibrary({
  lib,
  selected,
  onSelect,
  link,
  actions,
  leading,
  className,
}: {
  lib: ProblemLibraryState;
  selected: string | null;
  onSelect: (slug: string) => void;
  link?: LibraryLinks;
  /** Beside the search. */
  actions?: ReactNode;
  leading?: ReactNode;
  className?: string;
}) {
  const { problems, filtered, sections, counts, byStatus, groups, subtopics, companies } = lib;
  const topic =
    !lib.loading && filtered.length === 0 && lib.group === ALL
      ? topicForQuery(lib.query, groups)
      : null;
  const row = (p: ProblemSummary) => (
    <ProblemRow
      key={p.slug}
      p={p}
      status={lib.statusFor(p.slug)}
      starred={lib.starred?.has(p.slug) ?? false}
      selected={selected === p.slug}
      onSelect={() => onSelect(p.slug)}
      link={link}
      showCategory={lib.category === ALL}
      showTopics={lib.showTopics}
      showCompanies={lib.showCompanies}
    />
  );
  return (
    <section
      aria-labelledby="library-heading"
      className={cn('min-w-0 rounded-lg border border-border bg-surface', className)}
    >
      <h2 id="library-heading" className="sr-only">
        Problem library
      </h2>
      <Tabs value={lib.category} onValueChange={(v) => lib.setCategory(v as CategoryFilter)}>
        <TabsList
          aria-label="Category"
          className="h-10 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-border px-1 sm:px-2"
        >
          {CATEGORY_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="shrink-0 after:bottom-0">
              {t.label}
              {problems.data && !lib.loading && (
                <span className="hidden text-2xs font-normal text-fg-subtle tabular sm:inline">
                  {counts[t.value]}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="space-y-2.5 border-b border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-48 flex-1 max-sm:min-w-0">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-fg-subtle"
                aria-hidden
              />
              <Input
                type="search"
                placeholder={lib.showTopics ? 'Search problems or topics' : 'Search problems'}
                aria-label="Search problems"
                value={lib.query}
                onChange={(e) => lib.setQuery(e.target.value)}
                // 16px on phones and tablets, or iOS zooms in on focus.
                className="h-8 pl-8 max-lg:text-md max-sm:h-10"
              />
            </div>
            <Segmented
              aria-label="Difficulty"
              className={cn('max-sm:order-last max-sm:flex max-sm:w-full', TOUCH_SEGMENTS)}
              value={lib.difficulty}
              onValueChange={lib.setDifficulty}
              options={[
                { value: 'all', label: 'All' },
                { value: 'easy', label: 'Easy' },
                { value: 'medium', label: 'Medium' },
                { value: 'hard', label: 'Hard' },
              ]}
            />
            {actions}
            <DisplayMenu lib={lib} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={lib.group} onValueChange={lib.setGroup}>
              <SelectTrigger className="w-auto min-w-36 max-w-full max-sm:h-10" aria-label="Topic">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All topics</SelectItem>
                {groups.map((g) => (
                  <SelectItem key={g.slug} value={g.slug}>
                    {g.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {lib.group !== ALL && subtopics.length > 0 && (
              <Select value={lib.subtopic} onValueChange={lib.setSubtopic}>
                <SelectTrigger
                  className="w-auto min-w-36 max-w-full max-sm:h-10"
                  aria-label="Subtopic"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All subtopics</SelectItem>
                  {subtopics.map((t) => (
                    <SelectItem key={t.tag} value={t.tag}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {companies.length > 0 && (
              <Select value={lib.company} onValueChange={(c) => lib.setCompany(c as CompanyFilter)}>
                <SelectTrigger
                  className="w-auto min-w-36 max-w-full max-sm:h-10"
                  aria-label="Company"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All companies</SelectItem>
                  {companies.map((c) => (
                    <SelectItem key={c} value={c}>
                      {COMPANY_INFO[c].name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {lib.company !== ALL && (
              <div
                className="flex items-center gap-2 max-sm:min-h-10"
                title="Also list the closest public problems to the ones reported there, to practise the same patterns"
              >
                <Checkbox
                  id="include-similar"
                  checked={lib.includeSimilar}
                  onCheckedChange={(v) => lib.setIncludeSimilar(v === true)}
                />
                <label htmlFor="include-similar" className="text-sm text-fg-muted select-none">
                  Include similar public problems
                </label>
              </div>
            )}
            {lib.known && (
              <Segmented<StatusFilter>
                aria-label="Status"
                className={cn('max-sm:flex max-sm:w-full max-[24rem]:[&>*]:px-1', TOUCH_SEGMENTS)}
                value={lib.status}
                onValueChange={lib.setStatus}
                options={[
                  { value: 'all', label: `All ${byStatus.all}` },
                  { value: 'new', label: `New ${byStatus.new}`, hint: 'Not attempted yet' },
                  {
                    value: 'attempted',
                    label: `Attempted ${byStatus.attempted}`,
                    hint: 'Started or run, not solved yet',
                  },
                  {
                    value: 'solved',
                    label: `Solved ${byStatus.solved}`,
                    hint: 'You had a submission accepted, here or in your editor',
                  },
                ]}
              />
            )}
            {lib.starred && (
              <StarredFilter
                count={lib.starredCount}
                value={lib.onlyStarred}
                onChange={lib.setOnlyStarred}
              />
            )}
          </div>
        </div>

        <TabsContent value={lib.category}>
          <ul className="divide-y divide-border">
            {leading}
            {lib.loading &&
              Array.from({ length: 6 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: placeholders
                <li key={i} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                  <Skeleton className="h-5 w-12" />
                </li>
              ))}
            {problems.data?.length === 0 && (
              <li>
                <EmptyState title="The library is empty">
                  No problems have been loaded on this server yet.
                </EmptyState>
              </li>
            )}
            {sections.reported.map(row)}
            {sections.similar.length > 0 && lib.company !== ALL && (
              <li
                data-testid="similar-divider"
                className="bg-surface-2 px-4 py-2 text-xs font-medium text-fg-muted"
              >
                Similar practice
                <span className="font-normal">
                  {' '}
                  · close to problems reported at {COMPANY_INFO[lib.company].name}
                </span>
              </li>
            )}
            {sections.similar.map(row)}
            {problems.data && problems.data.length > 0 && !lib.loading && filtered.length === 0 && (
              <li>
                <EmptyState
                  icon={SearchIcon}
                  title="No problems match these filters"
                  action={
                    lib.filtersActive && (
                      <div className="flex flex-wrap justify-center gap-2">
                        {topic && (
                          <Button
                            size="sm"
                            onClick={() => lib.showTopic(topic.group, topic.subtopic)}
                          >
                            <ListFilterIcon /> Show the topic {topic.label}
                          </Button>
                        )}
                        <Button size="sm" onClick={lib.clearFilters}>
                          <XIcon /> Clear filters
                        </Button>
                      </div>
                    )
                  }
                >
                  {topic
                    ? 'The search looks at titles and companies. For a topic, use the topic filter.'
                    : 'Try a different search, category, topic or company.'}
                </EmptyState>
              </li>
            )}
          </ul>
        </TabsContent>
      </Tabs>
      {hasNothingToShow(problems) && (
        <ErrorState error={problems.error} onRetry={() => problems.refetch()} compact />
      )}
    </section>
  );
}
