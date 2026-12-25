import { z } from 'zod';
import { defineMinigame, MINIGAME_UNTIMED_MS } from './spec';

const BALLOON_MODES = ['classic', 'colours'] as const;
type BalloonMode = (typeof BALLOON_MODES)[number];

const BALLOON_RANGES: Record<BalloonMode, readonly number[]> = {
  classic: [32],
  colours: [8, 16, 32],
};
const BALLOON_COUNTS: Record<BalloonMode, number> = { classic: 20, colours: 24 };
export const BALLOON_PER_KIND = 8;
const BALLOON_MAX_PUMPS = 32;

const modeOf = (mode: string): BalloonMode => (mode === 'colours' ? 'colours' : 'classic');
export const balloonRanges = (mode: string) => BALLOON_RANGES[modeOf(mode)];
export const balloonCount = (mode: string) => BALLOON_COUNTS[modeOf(mode)];

export const balloonExpected = (n: number, k: number) => (k <= 0 || k >= n ? 0 : (k * (n - k)) / n);
export const balloonBestStop = (n: number) => n / 2;
export const balloonBestExpected = (n: number) => n / 4;

export const BalloonEntry = z.object({
  kind: z.int().min(0).max(2),
  pumps: z.int().min(0).max(BALLOON_MAX_PUMPS),
  burst: z.boolean(),
});
export type BalloonEntry = z.infer<typeof BalloonEntry>;

export const BalloonResult = z.object({
  balloons: z
    .array(BalloonEntry)
    .min(1)
    .max(Math.max(...Object.values(BALLOON_COUNTS))),
});
export type BalloonResult = z.infer<typeof BalloonResult>;

export const balloonScore = (r: BalloonResult) =>
  r.balloons.reduce((sum, b) => (b.burst ? sum : sum + b.pumps), 0);

export const balloon = defineMinigame<BalloonResult>({
  id: 'balloon',
  title: 'Balloon risk',
  blurb:
    'Pump a balloon for points and bank them before it bursts. Find how far to push your luck.',
  group: 'judgement',
  modes: [
    {
      id: 'classic',
      label: 'One kind',
      hint: '20 balloons that all follow the same hidden rule.',
    },
    {
      id: 'colours',
      label: 'Three kinds',
      hint: '24 balloons of three looks, each kind with its own hidden range to learn.',
    },
  ],
  result: BalloonResult,
  check(result, mode) {
    const problems: string[] = [];
    const ranges = balloonRanges(mode);
    if (result.balloons.length > balloonCount(mode))
      problems.push(
        `${result.balloons.length} balloons, more than the ${balloonCount(mode)} a run has`,
      );
    const perKind = [0, 0, 0];
    result.balloons.forEach((b, i) => {
      const n = ranges[b.kind];
      if (n === undefined) {
        problems.push(`balloon ${i + 1} is of a kind this mode does not have`);
        return;
      }
      perKind[b.kind] = (perKind[b.kind] ?? 0) + 1;
      if (b.pumps < 1) problems.push(`balloon ${i + 1} has no pumps`);
      else if (b.burst && b.pumps > n)
        problems.push(`balloon ${i + 1} burst after ${b.pumps} pumps, past its range`);
      else if (!b.burst && b.pumps >= n)
        problems.push(`balloon ${i + 1} survived ${b.pumps} pumps, which none of its kind can`);
    });
    if (ranges.length > 1 && perKind.some((c) => c > BALLOON_PER_KIND))
      problems.push(`more than ${BALLOON_PER_KIND} balloons of one kind`);
    return problems.slice(0, 3);
  },
  score: balloonScore,
  scoreUnit: 'points',
  maxElapsedMs: () => MINIGAME_UNTIMED_MS,
});
