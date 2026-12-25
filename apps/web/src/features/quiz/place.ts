'use client';
import type { QuizAttempt } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { humanize } from '@/lib/format';
import { qk, useMe } from '@/lib/queries';
import { trackForTopics } from '@/lib/track';
import { useSaveTrack, useTrack } from '@/lib/track-hooks';
import { parseOrigin, wayBack } from './origin';

/** Where an open quiz belongs: its track, its topics' titles and the way back. */
export function useQuizPlace(attempt: Pick<QuizAttempt, 'topics' | 'status'>) {
  const topics = useQuery({
    queryKey: qk.quizTopics,
    queryFn: api.quizTopics,
    staleTime: 5 * 60_000,
  });
  const titleOf = useCallback(
    (slug: string) => topics.data?.find((t) => t.slug === slug)?.title ?? humanize(slug),
    [topics.data],
  );
  const current = useTrack();
  const track = trackForTopics(attempt.topics, topics.data ?? [], current);
  // The header follows the quiz, once: a switch made while the quiz is open is the user's own.
  const save = useSaveTrack();
  const known = useMe().data !== undefined && topics.data !== undefined;
  const followed = useRef(false);
  useEffect(() => {
    if (!known || followed.current) return;
    followed.current = true;
    if (track !== current) save(track);
  }, [known, track, current, save]);
  const params = useSearchParams();
  const origin = parseOrigin(params);
  const [topic] = attempt.topics;
  const back = wayBack(
    origin,
    { topic, title: topic ? titleOf(topic) : '', finished: attempt.status === 'finished' },
    track,
  );
  return { track, titleOf, topicLine: attempt.topics.map(titleOf).join(', '), origin, back };
}
