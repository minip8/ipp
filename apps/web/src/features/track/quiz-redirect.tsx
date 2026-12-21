'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { quizTarget } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';

export function QuizRedirect() {
  const router = useRouter();
  const search = useSearchParams().toString();
  const track = useTrack();
  useEffect(() => {
    router.replace(quizTarget(search, track));
  }, [router, search, track]);
  return (
    <div className="flex justify-center pt-24" role="status" aria-label="Loading">
      <Spinner />
    </div>
  );
}
