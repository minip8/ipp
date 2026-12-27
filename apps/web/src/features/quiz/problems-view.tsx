'use client';
import type { ProblemSummary } from '@ipp/contracts';
import {
  ArrowRightIcon,
  BookOpenIcon,
  MousePointerClickIcon,
  ShuffleIcon,
  TimerIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CategoryBadge, DifficultyBadge } from '@/components/domain';
import { Button } from '@/components/ui/button';
import { ZedLink } from '@/features/editors/zed';
import { StarButton } from '@/features/marks/star-button';
import { pickToPractise } from '@/features/new/logic';
import {
  libraryRow,
  ProblemLibrary,
  ProblemPreview,
  RestrictionBadge,
  SkipLink,
  useProblemLibrary,
} from '@/features/new/problem-library';
import { SolveProblem, StatusLine } from '@/features/problem/solve';
import { scrollBehavior, useOnScreen } from '@/lib/layout-hooks';
import { MARKETPLACE, OPEN_VSX } from '@/lib/links';
import { ASSESSMENT_HREF, PROBLEM_PARAM, problemHref } from '@/lib/track';

const LINK = 'text-accent-text underline-offset-2 hover:underline';

export function ProblemsView() {
  const params = useSearchParams();
  const lib = useProblemLibrary({ inAddress: true });
  const selected = params.get(PROBLEM_PARAM);
  const [announced, setAnnounced] = useState('');
  const select = (p: ProblemSummary) => {
    const q = new URLSearchParams(window.location.search);
    q.set(PROBLEM_PARAM, p.slug);
    window.history.replaceState(null, '', `?${q.toString()}`);
    setAnnounced(`${p.title} chosen`);
  };
  const current = lib.library.find((p) => p.slug === selected);
  const status = current ? lib.statusFor(current.slug) : null;
  const card = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const cardOnScreen = useOnScreen(card);

  // Back to the place in the list: once, for the problem the page was opened with.
  const opened = useRef(selected);
  useEffect(() => {
    if (!lib.settled) return;
    if (opened.current) libraryRow(opened.current)?.scrollIntoView({ block: 'center' });
    opened.current = null;
  }, [lib.settled]);

  const pick = () => {
    const p = pickToPractise(lib.filtered, lib.progress, selected);
    if (p) select(p);
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Link
        href={ASSESSMENT_HREF}
        className="group flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm transition-colors hover:border-border-strong lg:col-span-2"
      >
        <TimerIcon className="size-4 shrink-0 text-accent-text" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="font-medium">Mock assessment</span>
          <span className="text-fg-muted max-sm:block">
            <span className="max-sm:hidden">: </span>2 or 3 problems under one clock, without an
            interviewer
          </span>
        </span>
        <ArrowRightIcon className="size-3.5 shrink-0 text-fg-muted" aria-hidden />
      </Link>
      <ProblemLibrary
        lib={lib}
        selected={selected}
        onSelect={(slug) => {
          const p = lib.library.find((x) => x.slug === slug);
          if (p) select(p);
        }}
        link={{ toCard: () => heading.current?.focus() }}
        actions={
          <Button
            onClick={pick}
            disabled={lib.filtered.length === 0}
            title="A random problem from this list, one you have not solved if there is one"
            className="max-sm:size-10 max-sm:px-0"
          >
            <ShuffleIcon />
            <span className="max-sm:sr-only">Pick for me</span>
          </Button>
        }
      />
      <section
        ref={card}
        id="problem-card"
        aria-labelledby="problem-card-heading"
        className="min-w-0 scroll-mt-20 rounded-lg border border-border bg-surface lg:sticky lg:top-20"
        data-testid="problem-card"
      >
        {current ? (
          <>
            <div className="space-y-2 border-b border-border p-4">
              {lib.filtered.includes(current) && (
                <SkipLink onClick={() => libraryRow(current.slug)?.focus()}>
                  Back to the list
                </SkipLink>
              )}
              <div className="flex items-start justify-between gap-2">
                <h2
                  ref={heading}
                  id="problem-card-heading"
                  tabIndex={-1}
                  className="min-w-0 pt-1 font-medium text-base"
                  data-testid="selected-problem"
                >
                  {current.title}
                </h2>
                <StarButton kind="problem" id={current.slug} className="-mr-1.5" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <DifficultyBadge difficulty={current.difficulty} />
                <CategoryBadge category={current.category} />
                <RestrictionBadge p={current} />
              </div>
              {status && <StatusLine status={status} />}
            </div>
            <div className="space-y-3 p-4">
              <ProblemPreview
                slug={current.slug}
                unavailable="The statement could not be loaded."
              />
              <Button asChild size="sm" className="w-full">
                <Link href={problemHref(current.slug)}>
                  <BookOpenIcon /> Read the full problem
                </Link>
              </Button>
            </div>
            <div className="border-t border-border p-4">
              <SolveProblem key={current.slug} problem={current} />
            </div>
          </>
        ) : (
          <div className="flex items-start gap-3 p-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-subtle">
              <MousePointerClickIcon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 text-sm">
              <h2 id="problem-card-heading" className="font-medium">
                No problem selected
              </h2>
              <Button
                size="sm"
                className="mt-3 max-sm:h-10"
                onClick={pick}
                disabled={lib.filtered.length === 0}
              >
                <ShuffleIcon /> Pick for me
              </Button>
              <p className="mt-3 text-fg-muted max-md:hidden" data-testid="get-extension">
                To solve them in your own editor, get interview++ for{' '}
                <a href={MARKETPLACE} target="_blank" rel="noreferrer" className={LINK}>
                  VS Code
                </a>
                , <ZedLink className={LINK} /> or{' '}
                <a href={OPEN_VSX} target="_blank" rel="noreferrer" className={LINK}>
                  other editors
                </a>
                .
              </p>
            </div>
          </div>
        )}
      </section>
      <p className="sr-only" aria-live="polite">
        {announced}
      </p>

      {current && !cardOnScreen && (
        <div className="bottom-bar fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <p className="min-w-0 flex-1 truncate text-sm font-medium">{current.title}</p>
            <Button
              size="lg"
              variant="primary"
              onClick={() =>
                document
                  .getElementById('problem-card')
                  ?.scrollIntoView({ behavior: scrollBehavior() })
              }
            >
              View problem
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
