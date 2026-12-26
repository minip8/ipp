import type { Difficulty } from '@ipp/contracts';
import { type Rand, shuffle } from '../random';

interface Candidate {
  slug: string;
  difficulty: Difficulty;
}

/**
 * A different problem at random for each difficulty asked for, the unsolved ones first. Null when
 * there are not enough.
 */
export function drawProblems<P extends Candidate>(
  pool: readonly P[],
  difficulties: readonly Difficulty[],
  solved: ReadonlySet<string>,
  rand?: Rand,
): P[] | null {
  const shuffled = shuffle(pool, rand);
  const order = [
    ...shuffled.filter((p) => !solved.has(p.slug)),
    ...shuffled.filter((p) => solved.has(p.slug)),
  ];
  const drawn: P[] = [];
  for (const d of difficulties) {
    const p = order.find((x) => x.difficulty === d && !drawn.includes(x));
    if (!p) return null;
    drawn.push(p);
  }
  return drawn;
}

/** A sign of someone at work on a pad. `opened`: it was only opened, for the first time. */
export interface Activity {
  padId: string;
  at: Date;
  opened: boolean;
}

/**
 * Seconds spent on each pad between `start` and `end`. Nothing records which pad is on screen, so
 * the time up to an edit or a run is counted for the pad it was made on (reading and thinking come
 * before typing), and the time up to a pad's first opening for the one worked on until then.
 * What follows the last activity is counted for none.
 */
export function assessmentTimes(
  activity: readonly Activity[],
  start: Date,
  end: Date,
): Map<string, number> {
  const ms = new Map<string, number>();
  let from = start.getTime();
  let current: string | null = null;
  for (const a of [...activity].sort((x, y) => x.at.getTime() - y.at.getTime())) {
    const at = Math.min(Math.max(a.at.getTime(), from), end.getTime());
    const padId: string = a.opened && current !== null ? current : a.padId;
    ms.set(padId, (ms.get(padId) ?? 0) + Math.max(0, at - from));
    from = Math.max(from, at);
    current = a.padId;
  }
  return new Map([...ms].map(([padId, v]) => [padId, Math.round(v / 1000)]));
}
