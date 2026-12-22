import { ArrowUpRightIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** From something in the history (a pad, a report, a quiz) back to the question it was about. */
export function SourceLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'underline decoration-border-strong underline-offset-4 hover:decoration-current',
        className,
      )}
      data-testid="source-link"
    >
      {children}
      <ArrowUpRightIcon className="ml-0.5 inline size-[0.9em] text-fg-subtle" aria-hidden />
    </Link>
  );
}
