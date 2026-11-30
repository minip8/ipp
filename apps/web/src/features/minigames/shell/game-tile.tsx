/**
 * One game on the Games tab: its name, a line on what it is, and under them the user's best or
 * that it has not been played. The assessment games and the mental math drill both use it, so
 * the tab reads as one list.
 */
import { ChevronRightIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

export function GameTile({
  href,
  testId,
  title,
  blurb,
  best,
}: {
  href: string;
  testId: string;
  title: string;
  blurb: string;
  /** What follows the trophy ("Best 7 at Forward · 3 runs"); null when there is no best yet. */
  best: ReactNode | null;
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
          {best ? (
            <>
              <TrophyIcon className="size-3.5 shrink-0 text-warn" aria-hidden />
              <span>{best}</span>
            </>
          ) : (
            <span className="text-fg-subtle">Not played yet</span>
          )}
        </span>
      </Link>
    </li>
  );
}
