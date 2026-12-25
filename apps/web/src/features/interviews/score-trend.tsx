'use client';
import {
  type PadFormat,
  QUANT_REPORT_DIMENSIONS,
  REPORT_DIMENSIONS,
  type ReportScores,
} from '@ipp/contracts';
import Link from 'next/link';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { DIMENSION_LABEL, SCORE_WORD } from '@/features/report/scorecard';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { lowestLately } from './logic';

const FORMATS: { format: PadFormat; title: string }[] = [
  { format: 'coding', title: 'Your coding scores' },
  { format: 'quant', title: 'Your scores on questions' },
];

const cellTone = (score: number) =>
  score >= 3
    ? 'bg-ok-soft text-ok-text'
    : score === 2
      ? 'bg-warn-soft text-warn-text'
      : 'bg-bad-soft text-bad-text';

/** One report is no trend, so a format is shown from its second on. */
export function ScoreTrend({ scores }: { scores: readonly ReportScores[] }) {
  const shown = FORMATS.map((f) => ({
    ...f,
    reports: scores.filter((s) => s.format === f.format),
  })).filter((f) => f.reports.length > 1);
  if (shown.length === 0) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {shown.map((f) => (
        <FormatTrend key={f.format} {...f} />
      ))}
    </div>
  );
}

function FormatTrend({
  format,
  title,
  reports,
}: {
  format: PadFormat;
  title: string;
  reports: ReportScores[];
}) {
  const dimensions = format === 'coding' ? REPORT_DIMENSIONS : QUANT_REPORT_DIMENSIONS;
  const lowest = lowestLately(reports, dimensions);
  const oldestFirst = reports.toReversed();
  return (
    <Card aria-label={title} data-testid={`score-trend-${format}`}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <span className="text-xs text-fg-subtle">Last {reports.length} reports, newest right</span>
      </CardHeader>
      <div className="overflow-x-auto px-4 py-3">
        <table className="text-xs" aria-label={title}>
          <thead className="sr-only">
            <tr>
              <th>Dimension</th>
              {oldestFirst.map((r) => (
                <th key={r.padId}>
                  {r.title}, {formatDateTime(r.startedAt)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dimensions.map((d) => (
              <tr key={d}>
                <th scope="row" className="py-0.5 pr-3 text-left font-medium whitespace-nowrap">
                  {DIMENSION_LABEL[d]}
                </th>
                {oldestFirst.map((r) => {
                  const score = r.scores.find((s) => s.dimension === d)?.score;
                  return (
                    <td key={r.padId} className="p-0.5">
                      {score === undefined ? (
                        <span className="flex size-5 items-center justify-center text-fg-subtle">
                          <span aria-hidden>·</span>
                          <span className="sr-only">Not scored</span>
                        </span>
                      ) : (
                        <Link
                          href={`/pads/${r.padId}/report`}
                          title={`${r.title}, ${formatDateTime(r.startedAt)}: ${SCORE_WORD[score] ?? ''}`}
                          className={cn(
                            'flex size-5 items-center justify-center rounded-[4px] font-medium tabular',
                            cellTone(score),
                          )}
                        >
                          {score}
                        </Link>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {lowest && (
          <p className="mt-2 text-xs text-fg-muted" data-testid="lowest-lately">
            Lowest lately: <span className="font-medium text-fg">{DIMENSION_LABEL[lowest]}</span>
          </p>
        )}
      </div>
    </Card>
  );
}
