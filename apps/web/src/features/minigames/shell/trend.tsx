import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { trendOf } from './logic';

const W = 328;
const H = 84;
const LEFT = 30;
const RIGHT = 8;
const PAD = 10;

const number = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1)).replace('-', '−');

/** The scores of one mode's runs over time, given newest first. The list below it is its table. */
export function ScoreTrend({
  runs,
  label,
}: {
  runs: readonly { id: string; score: number; finishedAt: string }[];
  label: string;
}) {
  const trend = trendOf(runs);
  if (!trend) return null;
  const { best, recentMean, recentCount } = trend;
  const scores = trend.runs.map((r) => r.score);
  const [lo, hi] = [Math.min(...scores), Math.max(...scores)];
  const last = trend.runs.length - 1;
  const x = (i: number) => LEFT + (i / last) * (W - LEFT - RIGHT - 4) + 2;
  const y = (v: number) => (hi === lo ? H / 2 : PAD + ((hi - v) / (hi - lo)) * (H - 2 * PAD));
  const mean = number(Math.round(recentMean * 10) / 10);
  const spoken = `Scores of your last ${trend.runs.length} runs at ${label}: best ${best.score}, average of the last ${recentCount} ${mean}.`;
  return (
    <div className="px-4 pt-3 pb-3" data-testid="score-trend">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-fg-muted">
        <span>Last {trend.runs.length} runs</span>
        <span>
          Average of last {recentCount}{' '}
          <span className="font-semibold text-fg tabular" data-testid="trend-mean">
            {mean}
          </span>
        </span>
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 w-full max-w-md"
        role="img"
        aria-label={spoken}
      >
        {(hi === lo ? [hi] : [hi, lo]).map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} className="stroke-border" />
            <text
              x={LEFT - 6}
              y={y(v) + 3.5}
              textAnchor="end"
              fontSize="10"
              className="fill-fg-muted tabular"
            >
              {number(v)}
            </text>
          </g>
        ))}
        <line
          x1={x(last - recentCount + 1)}
          x2={x(last)}
          y1={y(recentMean)}
          y2={y(recentMean)}
          className="stroke-fg-subtle"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <polyline
          points={trend.runs.map((r, i) => `${x(i)},${y(r.score)}`).join(' ')}
          className="fill-none stroke-accent"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {trend.runs.map((r, i) => {
          const isBest = r === best;
          return (
            <g key={r.id}>
              {(isBest || i === last || trend.runs.length <= 12) && (
                <circle
                  cx={x(i)}
                  cy={y(r.score)}
                  r={isBest ? 5 : 4}
                  strokeWidth="2"
                  className={cn('stroke-surface', isBest ? 'fill-warn' : 'fill-accent')}
                />
              )}
              <circle cx={x(i)} cy={y(r.score)} r="10" className="fill-transparent">
                <title>
                  {`${r.score}${isBest ? ' (best)' : ''}, ${formatRelative(r.finishedAt)}`}
                </title>
              </circle>
            </g>
          );
        })}
      </svg>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-fg-muted" aria-hidden>
        <span className="size-2 rounded-full bg-warn" /> Best: {number(best.score)}
        <span className="ml-3 w-4 border-t-2 border-dashed border-fg-subtle" /> Average
      </p>
    </div>
  );
}
