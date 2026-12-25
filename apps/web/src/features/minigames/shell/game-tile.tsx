import { ChevronRightIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export function GameTile({
  href,
  testId,
  title,
  blurb,
  loading,
  played,
}: {
  href: string;
  testId: string;
  title: string;
  blurb: string;
  loading?: boolean;
  /** What was played, null when nothing was. Left out while that is not known. */
  played?: { best: boolean; text: ReactNode } | null;
}) {
  return (
    <li>
      <Link
        href={href}
        data-testid={testId}
        className="group flex h-full flex-col rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="flex items-center gap-2">
          <span className="text-sm font-semibold">{title}</span>
          <ChevronRightIcon
            className="ml-auto size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
        <span className="mt-1 block text-sm text-fg-muted">{blurb}</span>
        <span className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-fg-muted">
          {loading ? (
            <Skeleton className="h-4.5 w-32" />
          ) : played ? (
            <>
              {played.best && <TrophyIcon className="size-3.5 shrink-0 text-warn" aria-hidden />}
              <span>{played.text}</span>
            </>
          ) : (
            played === null && <span className="text-fg-subtle">Not played yet</span>
          )}
        </span>
      </Link>
    </li>
  );
}
