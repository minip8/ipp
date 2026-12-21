'use client';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';
import type { Names } from './logic';

export function useStageNames(need: { problems: boolean; topics: boolean } = ALL): Names {
  const problems = useQuery({
    queryKey: qk.problems({}),
    queryFn: () => api.problems(),
    enabled: need.problems,
  });
  const topics = useQuery({
    queryKey: qk.quizTopics,
    queryFn: api.quizTopics,
    enabled: need.topics,
  });
  const p = problems.data;
  const t = topics.data;
  return useMemo(
    () => ({
      problem: (slug: string) => p?.find((x) => x.slug === slug)?.title,
      topic: (slug: string) => t?.find((x) => x.slug === slug)?.title,
    }),
    [p, t],
  );
}

const ALL = { problems: true, topics: true };
