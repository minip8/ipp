'use client';
import type { Track } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { PlayIcon } from 'lucide-react';
import Link from 'next/link';
import { InlineError, useRetryCountdown } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { formatPercent } from '@/lib/format';
import { isOpening, qk } from '@/lib/queries';
import { roadmapHref, topicsOf } from '@/lib/track';
import { PRACTICE_ROUND } from './logic';
import { weakestAreas } from './roadmap-logic';
import { useStartAttempt } from './start';

export function WeakestAreas({ track }: { track: Track }) {
  const roadmap = useQuery({ queryKey: qk.quizRoadmap, queryFn: api.quizRoadmap });
  const start = useStartAttempt();
  const wait = useRetryCountdown(start.error);
  const topics = topicsOf(roadmap.data ?? [], track);
  const areas = weakestAreas(topics);
  if (areas.length === 0) return null;
  return (
    <Card aria-labelledby="weakest-heading" className="p-4" data-testid="weakest-areas">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1">
          <h2 id="weakest-heading" className="text-sm font-semibold">
            Your weakest areas
          </h2>
          <ul className="mt-1.5 space-y-1">
            {areas.map((a) => (
              <li key={a.id} className="flex items-baseline gap-2 text-sm">
                <Link
                  href={roadmapHref(track, { topic: a.topic, node: a.id })}
                  className="truncate hover:underline"
                >
                  {a.title}
                </Link>
                <span className="shrink-0 text-xs text-fg-muted tabular">
                  {formatPercent(a.accuracy)} accuracy
                </span>
              </li>
            ))}
          </ul>
        </div>
        <Button
          className="max-sm:h-10 max-sm:w-full"
          disabled={isOpening(start) || wait > 0}
          onClick={() =>
            start.mutate({
              topics: [...new Set(areas.map((a) => a.topic))],
              nodes: areas.map((a) => a.id),
              mode: 'practice',
              count: PRACTICE_ROUND,
              focusWeak: true,
            })
          }
        >
          {isOpening(start) ? <Spinner /> : <PlayIcon />}
          {wait > 0 ? `Try again in ${wait}s` : 'Practise these'}
        </Button>
      </div>
      <InlineError error={start.error} className="mt-3" />
    </Card>
  );
}
