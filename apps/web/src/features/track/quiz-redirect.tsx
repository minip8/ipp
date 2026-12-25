'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { useMe } from '@/lib/queries';
import { quizTarget } from '@/lib/track';
import { useSaveTrack } from '@/lib/track-hooks';
import { TrackChooser } from './home-redirect';

export function QuizRedirect() {
  const me = useMe();
  const router = useRouter();
  const search = useSearchParams().toString();
  const save = useSaveTrack();
  const target = me.data?.track ? quizTarget(search, me.data.track) : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);
  if (me.data && !target) return <TrackChooser onChoose={save} />;
  return (
    <div className="flex justify-center pt-24" role="status" aria-label="Loading">
      <Spinner />
    </div>
  );
}
