'use client';
import { ArrowRightIcon, ListChecksIcon, LockIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { assessmentHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { usePad } from './session';

/** Which problem of a mock assessment this is, and the way to the others. */
export function AssessmentChip({ compact }: { compact?: boolean }) {
  const { state, assessment } = usePad();
  if (!assessment) return null;
  const { problems } = assessment;
  const index = problems.findIndex((p) => p.padId === state.pad.id);
  const position = `Problem ${index + 1} of ${problems.length}`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="assessment-chip"
          aria-label={`${position} of the mock assessment`}
          className={cn(
            'touch-hit inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-accent-soft px-1.5 text-2xs font-medium whitespace-nowrap text-accent-text hover:bg-accent-soft/70',
            compact ? 'h-6' : 'h-5',
          )}
        >
          <ListChecksIcon className="size-3" aria-hidden />
          {compact ? `${index + 1}/${problems.length}` : position}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <p className="text-2xs font-medium tracking-wider text-fg-subtle uppercase">
          Mock assessment
        </p>
        <ul className="mt-1 -mx-2">
          {problems.map((p) => (
            <li key={p.padId}>
              <Link
                href={`/pads/${p.padId}`}
                aria-current={p.padId === state.pad.id ? 'page' : undefined}
                className="flex min-h-9 items-center gap-2 rounded-md px-2 text-sm hover:bg-surface-3 aria-[current]:font-medium aria-[current]:text-accent-text"
              >
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                {p.status === 'ended' && (
                  <span className="inline-flex items-center gap-1 text-xs font-normal text-fg-muted">
                    <LockIcon className="size-3" aria-hidden /> Finished
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
        <Button asChild size="sm" className="mt-3">
          <Link href={assessmentHref(assessment.id)}>
            Open the assessment <ArrowRightIcon />
          </Link>
        </Button>
      </PopoverContent>
    </Popover>
  );
}
