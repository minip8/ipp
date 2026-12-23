'use client';
import { BookOpenIcon, MousePointerClickIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { CategoryBadge, DifficultyBadge } from '@/components/domain';
import { Button } from '@/components/ui/button';
import {
  ProblemLibrary,
  ProblemPreview,
  RestrictionBadge,
  useProblemLibrary,
} from '@/features/new/problem-library';
import { SolveActions, StatusLine } from '@/features/problem/solve';
import { useOnScreen } from '@/lib/layout-hooks';
import { PROBLEM_PARAM, problemHref } from '@/lib/track';

export function ProblemsView() {
  const params = useSearchParams();
  const lib = useProblemLibrary();
  const [selected, setSelected] = useState<string | null>(params.get(PROBLEM_PARAM));
  const select = (slug: string) => {
    setSelected(slug);
    const q = new URLSearchParams(window.location.search);
    q.set(PROBLEM_PARAM, slug);
    window.history.replaceState(null, '', `?${q.toString()}`);
  };
  const current = lib.library.find((p) => p.slug === selected);
  const status = current ? lib.statusFor(current.slug) : null;
  const card = useRef<HTMLElement>(null);
  const cardOnScreen = useOnScreen(card);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <ProblemLibrary lib={lib} selected={selected} onSelect={select} />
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
              <h2
                id="problem-card-heading"
                className="font-medium text-base"
                data-testid="selected-problem"
              >
                {current.title}
              </h2>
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
              <SolveActions key={current.slug} problem={current} />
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
            </div>
          </div>
        )}
      </section>

      {current && !cardOnScreen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-2 pb-[calc(0.5rem_+_env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <p className="min-w-0 flex-1 truncate text-sm font-medium">{current.title}</p>
            <Button
              size="lg"
              variant="primary"
              onClick={() =>
                document.getElementById('problem-card')?.scrollIntoView({ behavior: 'smooth' })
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
