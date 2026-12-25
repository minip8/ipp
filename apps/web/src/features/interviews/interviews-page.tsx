'use client';
import type { Track } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { PageTabPanel, PageTabs, usePageView } from '@/components/page-tabs';
import { LoadErrorLine } from '@/components/states';
import { DeletePadDialog } from '@/features/delete-pad/delete-pad-dialog';
import type { DeleteTarget } from '@/features/delete-pad/logic';
import { api } from '@/lib/api';
import { hasNothingToShow, qk } from '@/lib/queries';
import { INTERVIEW_VIEWS } from '@/lib/track';
import { cn } from '@/lib/utils';
import { InterviewHistory } from './interview-history';
import { NewInterview } from './new-interview';
import { ActiveRows } from './pad-lists';

export function InterviewsPage({ track }: { track: Track }) {
  const [view, setView] = usePageView(INTERVIEW_VIEWS);
  const overview = useQuery({
    queryKey: qk.interviewOverview(track),
    queryFn: () => api.interviewOverview(track),
  });
  const { data } = overview;
  const [toDelete, setToDelete] = useState<DeleteTarget | null>(null);

  return (
    <div
      className={cn(
        'mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:pb-8',
        view === 'start'
          ? 'pb-[calc(6rem_+_env(safe-area-inset-bottom))]'
          : 'pb-[calc(2rem_+_env(safe-area-inset-bottom))]',
      )}
    >
      <PageHeader
        title="Interviews"
        stats={
          data
            ? [
                { label: 'Interviews', value: data.finished },
                ...(track === 'software' ? [{ label: 'Solved', value: data.solved }] : []),
              ]
            : null
        }
      />

      {hasNothingToShow(overview) && (
        <LoadErrorLine className="mt-6" onRetry={() => overview.refetch()}>
          Your interviews could not be loaded. One you have in progress is not lost.
        </LoadErrorLine>
      )}
      {data && <ActiveRows rows={data.active} onDelete={setToDelete} />}

      <PageTabs
        className="mt-6"
        label="Interviews"
        value={view}
        onValueChange={setView}
        tabs={[
          { value: 'start', label: 'New interview' },
          { value: 'history', label: 'History', count: data?.finished ?? null },
        ]}
      >
        <PageTabPanel value="start" keepMounted className="mt-5">
          <NewInterview track={track} />
        </PageTabPanel>
        <PageTabPanel value="history" className="mt-5">
          <InterviewHistory track={track} onDelete={setToDelete} />
        </PageTabPanel>
      </PageTabs>
      <DeletePadDialog target={toDelete} onClose={() => setToDelete(null)} />
    </div>
  );
}
