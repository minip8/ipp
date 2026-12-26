'use client';
import { ArrowRightIcon, CheckIcon } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type CodingStep, GROUP_SOLVES, groupHref } from './coding';

/** `known`: the progress has loaded. Without it the groups are shown with no word on how far. */
export function CodingPath({ steps, known }: { steps: CodingStep[]; known: boolean }) {
  return (
    <section aria-labelledby="coding-heading" className="min-w-0">
      <h2 id="coding-heading" className="text-sm font-semibold">
        Coding problems
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        Work through these alongside the topics below. A group is done at {GROUP_SOLVES} solved
        problems of at least two difficulties, or all it has.
      </p>
      <ol className="mt-3 grid list-none gap-2 sm:grid-cols-2" data-testid="coding-steps">
        {steps.map((s) => {
          const next = known && s.next;
          return (
            <li key={s.group.slug}>
              <Link
                href={groupHref(s.group.slug)}
                prefetch={false}
                className={cn(
                  'flex h-full items-center gap-3 rounded-lg border bg-surface px-4 py-3 text-sm transition-colors hover:border-border-strong',
                  next ? 'border-accent/60 ring-1 ring-accent/30' : 'border-border',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{s.group.label}</span>
                    {next && <Badge tone="accent">Next up</Badge>}
                    {known && s.done && (
                      <Badge tone="ok">
                        <CheckIcon /> Done
                      </Badge>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs text-fg-muted tabular">
                    {known ? `Solved ${s.solved} of ${s.total}` : plural(s.total, 'problem')}
                  </span>
                </span>
                <ArrowRightIcon className="size-3.5 shrink-0 text-fg-subtle" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
