/** The list of problems: what is searched, left out and marked. No `vscode` here: tests run it. */
import {
  type Difficulty,
  type EditorLibrary,
  groupTags,
  LANGUAGE_LABELS,
  type ProblemStatus,
  type ProblemSummary,
  TOPIC_GROUPS,
} from '@ipp/contracts';

export type Entry = Pick<ProblemSummary, 'slug' | 'title' | 'difficulty' | 'tags' | 'languages'> & {
  status: ProblemStatus;
  /** On this machine, so it opens without a connection. */
  saved: boolean;
};

export interface Filter {
  unsolved: boolean;
  difficulty: Difficulty | null;
  /** The label of a topic group. */
  topic: string | null;
}
export const NO_FILTER: Filter = { unsolved: false, difficulty: null, topic: null };

export function entries({ problems, progress }: EditorLibrary, saved: Set<string>): Entry[] {
  const status = new Map(progress.map((p) => [p.slug, p.status]));
  return problems.map(({ slug, title, difficulty, tags, languages }) => ({
    slug,
    title,
    difficulty,
    tags,
    languages,
    status: status.get(slug) ?? 'new',
    saved: saved.has(slug),
  }));
}

export function topics(from: Entry[]): { label: string; entries: Entry[] }[] {
  return TOPIC_GROUPS.map((g) => {
    const tags = groupTags(g);
    return { label: g.label, entries: from.filter((e) => e.tags.some((t) => tags.includes(t))) };
  }).filter((t) => t.entries.length > 0);
}

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}+#]+/u);

/** Each word may be found somewhere else: "medium graph" is one of difficulty and one of topic. */
function matches(e: Entry, query: string): boolean {
  const title = e.title.toLowerCase();
  const others = words(
    [
      e.difficulty,
      e.status,
      e.status === 'solved' ? '' : 'unsolved',
      ...e.tags,
      ...e.languages.map((l) => LANGUAGE_LABELS[l]),
    ].join(' '),
  );
  return words(query).every((w) => title.includes(w) || others.some((o) => o.startsWith(w)));
}

export function search(from: Entry[], filter: Filter, query: string): Entry[] {
  const topic = filter.topic && topics(from).find((t) => t.label === filter.topic)?.entries;
  return from.filter(
    (e) =>
      !(filter.unsolved && e.status === 'solved') &&
      !(filter.difficulty && e.difficulty !== filter.difficulty) &&
      !(topic && !topic.includes(e)) &&
      matches(e, query),
  );
}

/** What can be opened comes first when the website cannot be asked. */
export const savedFirst = (from: Entry[]) => [
  ...from.filter((e) => e.saved),
  ...from.filter((e) => !e.saved),
];

const relative = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });
export function ago(at: number, now = Date.now()): string {
  const min = Math.round((now - at) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return relative.format(-min, 'minute');
  if (min < 36 * 60) return relative.format(-Math.round(min / 60), 'hour');
  return relative.format(-Math.round(min / 1440), 'day');
}
