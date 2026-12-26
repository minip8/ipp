'use client';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightIcon } from 'lucide-react';
import Link from 'next/link';
import { LANG_LABEL } from '@/components/domain';
import { RelativeTime } from '@/components/relative-time';
import { ErrorState } from '@/components/states';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { PadOutcome } from '@/features/interviews/pad-lists';
import { api } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { attemptLabel } from './logic';

export function Attempts({ slug }: { slug: string }) {
  const pads = useQuery({
    queryKey: qk.padsOnProblem(slug),
    queryFn: () => api.padsOnProblem(slug),
  });
  const attempts = pads.data ?? [];
  if (pads.isPending || (!hasNothingToShow(pads) && attempts.length === 0)) return null;
  return (
    <Card aria-labelledby="attempts-heading" data-testid="attempts">
      <CardHeader>
        <CardTitle id="attempts-heading">Your attempts</CardTitle>
      </CardHeader>
      {hasNothingToShow(pads) ? (
        <ErrorState error={pads.error} onRetry={() => pads.refetch()} compact />
      ) : (
        <ul className="divide-y divide-border">
          {attempts.map((p) => (
            <li key={p.id}>
              <Link
                href={`/pads/${p.id}`}
                className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{attemptLabel(p)}</span>
                  <span className="mt-0.5 block text-xs text-fg-muted">
                    {LANG_LABEL[p.language]} · <RelativeTime iso={p.startedAt} />
                  </span>
                </span>
                {p.status === 'active' ? (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-accent-text">
                    In progress <ArrowRightIcon className="size-3.5" aria-hidden />
                  </span>
                ) : (
                  <PadOutcome p={p} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
