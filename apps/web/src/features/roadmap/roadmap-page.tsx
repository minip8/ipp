'use client';
import type { Track } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { PageHeader, TAB_PAGE } from '@/components/page-header';
import { PageTabPanel, PageTabs, usePageView } from '@/components/page-tabs';
import { ErrorState } from '@/components/states';
import { Card } from '@/components/ui/card';
import { QuizRoadmap } from '@/features/quiz/roadmap';
import { nodeState } from '@/features/quiz/roadmap-logic';
import { api } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { ROADMAP_VIEWS, topicsOf } from '@/lib/track';
import { pathTopicSlugs, pickPath } from './logic';
import { PathSkeleton, QuantStudyPath, SoftwareStudyPath } from './study-path';
import { useQuantPath } from './use-quant-path';

export function RoadmapPage({ track }: { track: Track }) {
  const [view, setView] = usePageView(ROADMAP_VIEWS);
  const topics = useQuery({ queryKey: qk.quizTopics, queryFn: api.quizTopics });
  const mine = useMemo(() => topicsOf(topics.data ?? [], track), [topics.data, track]);
  const quantPath = useQuantPath();
  const counted = useMemo(() => {
    if (track !== 'quant' || view !== 'path') return mine;
    const slugs = pathTopicSlugs(pickPath(track, quantPath.path), topics.data ?? [], track);
    return (topics.data ?? []).filter((t) => slugs.includes(t.slug));
  }, [track, view, mine, topics.data, quantPath.path]);
  const done = counted.filter((t) => nodeState(t) === 'complete').length;
  return (
    <div className={TAB_PAGE}>
      <PageHeader
        title="Roadmap"
        stats={
          topics.data && counted.length > 0
            ? [
                {
                  label: 'Topics done',
                  value: (
                    <>
                      {done}
                      <span className="font-normal text-fg-subtle">/{counted.length}</span>
                    </>
                  ),
                },
              ]
            : null
        }
      />
      <PageTabs
        className="mt-6"
        label="Roadmap"
        value={view}
        onValueChange={setView}
        tabs={[
          { value: 'path', label: 'Study path' },
          { value: 'maps', label: 'Topic maps' },
        ]}
      >
        <PageTabPanel value="path" className="mt-5">
          {topics.isPending ? (
            <PathSkeleton />
          ) : hasNothingToShow(topics) ? (
            <Card>
              <ErrorState error={topics.error} onRetry={() => topics.refetch()} />
            </Card>
          ) : track === 'quant' ? (
            <QuantStudyPath topics={topics.data} {...quantPath} />
          ) : (
            <SoftwareStudyPath topics={topics.data} />
          )}
        </PageTabPanel>
        <PageTabPanel value="maps" className="mt-5">
          <QuizRoadmap track={track} />
        </PageTabPanel>
      </PageTabs>
    </div>
  );
}
