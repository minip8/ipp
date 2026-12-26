import type { Difficulty, ProblemSummary, QuantReport } from '@ipp/contracts';
import { type progressMap, statusOf } from '@/features/new/logic';

const RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

type Problem = Pick<ProblemSummary, 'slug' | 'title' | 'difficulty' | 'tags'>;

/**
 * The unsolved problems nearest to the one just worked on, by the topics they share: one no
 * harder than it and one a step harder (both no harder after a hard one). After a solved problem
 * the harder one comes first.
 */
export function nextProblems(
  problems: readonly Problem[],
  after: Pick<Problem, 'slug' | 'difficulty' | 'tags'>,
  progress: ReturnType<typeof progressMap>,
  solved: boolean,
): Problem[] {
  const tags = new Set(after.tags);
  const level = RANK[after.difficulty];
  const near = problems
    .filter((p) => p.slug !== after.slug && statusOf(progress, p.slug) !== 'solved')
    .map((p) => ({ p, shared: p.tags.filter((t) => tags.has(t)).length, rank: RANK[p.difficulty] }))
    .filter((x) => x.shared > 0)
    // The list's own order settles the rest: `sort` is stable.
    .sort((a, b) => b.shared - a.shared || b.rank - a.rank);
  const easier = near.filter((x) => x.rank <= level);
  const harder = near.find((x) => x.rank === level + 1);
  const picks = level === RANK.hard ? easier.slice(0, 2) : [easier[0], harder];
  const found = picks.flatMap((x) => (x ? [x.p] : []));
  return solved && harder ? found.reverse() : found;
}

const MISSED_BELOW = 0.7;

type MissedArea = { topic: string; topicTitle: string; subtopic: string; questions: number };

/** The subtopics of the bank questions that were asked and not answered well, in round order. */
export function missedAreas(quant: Pick<QuantReport, 'questions'>): MissedArea[] {
  const out = new Map<string, MissedArea>();
  for (const q of quant.questions) {
    if (q.type === 'game' || q.status === 'not_reached') continue;
    // An answer nobody judged is not known to be wrong; one that never came is.
    const missed = q.verdict ? q.verdict.score < MISSED_BELOW : q.status !== 'answered';
    if (!missed) continue;
    const key = `${q.topic}/${q.subtopic}`;
    const area = out.get(key);
    if (area) area.questions++;
    else
      out.set(key, {
        topic: q.topic,
        topicTitle: q.topicTitle,
        subtopic: q.subtopic,
        questions: 1,
      });
  }
  return [...out.values()];
}
