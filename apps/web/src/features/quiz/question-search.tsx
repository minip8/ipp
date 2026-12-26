'use client';
import { QUIZ_SEARCH_MAX_CHARS, type QuizSearchResults, type Track } from '@ipp/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRightIcon, SearchIcon, SearchXIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { DifficultyBadge } from '@/components/domain';
import { MathText } from '@/components/math-markdown';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';
import { hasNothingToShow, qk } from '@/lib/queries';
import { bankHref, DEFAULT_FILTERS } from './bank-logic';
import { summarySegments, TYPE_LABEL } from './logic';
import { PHONE_FIELD } from './question';

/** One letter is in nearly every question. */
export const isSearch = (text: string) => text.length >= 2;

export function QuestionSearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-subtle"
      />
      <Input
        ref={input}
        type="search"
        value={value}
        maxLength={QUIZ_SEARCH_MAX_CHARS}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || !value) return;
          e.preventDefault();
          onChange('');
        }}
        aria-label="Search all questions"
        placeholder="Search the questions of every topic"
        autoComplete="off"
        spellCheck={false}
        className={`h-9 pr-10 pl-9 max-sm:h-10 [&::-webkit-search-cancel-button]:hidden ${PHONE_FIELD}`}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('');
            input.current?.focus();
          }}
          className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-fg-subtle hover:bg-surface-3 hover:text-fg max-sm:right-1 max-sm:size-8"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
    </div>
  );
}

function TopicMatches({ topic, q }: { topic: QuizSearchResults['topics'][number]; q: string }) {
  const filters = { ...DEFAULT_FILTERS, q };
  return (
    <Card aria-label={topic.title}>
      <CardHeader>
        <CardTitle>{topic.title}</CardTitle>
        <span className="text-xs text-fg-subtle tabular">
          {plural(topic.count, 'match', 'matches')}
        </span>
      </CardHeader>
      <ul className="divide-y divide-border">
        {topic.questions.map((question) => (
          <li key={question.id}>
            <Link
              href={bankHref(topic.slug, filters, question.id)}
              className="block px-4 py-2.5 transition-colors hover:bg-surface-2 focus-visible:outline-offset-[-2px]"
            >
              <span className="line-clamp-2 text-sm">
                <MathText>{summarySegments(question.prompt)}</MathText>
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-fg-subtle">
                <DifficultyBadge difficulty={question.difficulty} />
                <span>{TYPE_LABEL[question.type]}</span>
                <span aria-hidden>·</span>
                <span>{question.subtopic}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {topic.count > topic.questions.length && (
        <Link
          href={bankHref(topic.slug, filters)}
          className="flex items-center gap-1.5 border-t border-border px-4 py-2 text-sm font-medium text-accent-text hover:bg-surface-2 focus-visible:outline-offset-[-2px] max-sm:py-3"
        >
          Show all {topic.count} in {topic.title}
          <ArrowRightIcon className="ml-auto size-3.5" />
        </Link>
      )}
    </Card>
  );
}

export function QuestionSearchResults({
  track,
  q,
  onClear,
}: {
  track: Track;
  q: string;
  onClear: () => void;
}) {
  const found = useQuery({
    queryKey: qk.quizSearch({ track, q }),
    queryFn: () => api.quizSearch({ track, q }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  if (found.isPending)
    return (
      <div role="status" aria-busy="true" aria-label="Searching" className="space-y-3">
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-32 w-full rounded-lg" />
      </div>
    );
  if (hasNothingToShow(found))
    return (
      <Card>
        <ErrorState error={found.error} onRetry={() => found.refetch()} />
      </Card>
    );
  const { topics = [] } = found.data ?? {};
  const total = topics.reduce((n, t) => n + t.count, 0);
  return (
    <section
      aria-label="Search results"
      aria-busy={found.isPlaceholderData}
      data-testid="search-results"
      className="space-y-3"
    >
      <p role="status" className={total === 0 ? 'sr-only' : 'text-sm text-fg-muted tabular'}>
        {total === 0
          ? 'No questions match'
          : `${plural(total, 'question')} in ${plural(topics.length, 'topic')}`}
      </p>
      {total === 0 ? (
        <Card>
          <EmptyState
            icon={SearchXIcon}
            title="No questions match"
            action={
              <Button size="sm" onClick={onClear}>
                Clear search
              </Button>
            }
          >
            Every word has to appear in a question. Try fewer, or other words.
          </EmptyState>
        </Card>
      ) : (
        topics.map((t) => <TopicMatches key={t.slug} topic={t} q={q} />)
      )}
    </section>
  );
}
