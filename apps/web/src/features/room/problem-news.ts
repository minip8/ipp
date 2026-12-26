import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { usePad } from '@/features/pad/session';
import { hostOf } from './logic';

/** Tells those who did not choose it that the room's problem changed, and with it their code. */
export function useProblemNews(onChange: () => void) {
  const { state, isRoom, isHost } = usePad();
  const slug = state.pad.problemSlug;
  const seen = useRef(slug);
  const latest = useRef(onChange);
  latest.current = onChange;
  const news = useRef('');
  news.current = `${hostOf(state.members)?.name ?? 'Your interviewer'} ${
    state.problem ? `changed the problem to ${state.problem.title}` : 'switched to a blank editor'
  }`;
  useEffect(() => {
    if (seen.current === slug) return;
    seen.current = slug;
    if (!isRoom || isHost) return;
    toast.message(news.current, {
      id: 'problem-news',
      description: 'Your earlier code is kept.',
      position: 'top-center',
      duration: 8000,
    });
    latest.current();
  }, [slug, isRoom, isHost]);
}
