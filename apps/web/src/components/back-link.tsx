import { ArrowLeftIcon } from 'lucide-react';
import Link from 'next/link';
import type * as React from 'react';
import { cn } from '@/lib/utils';

export const NAV_LINK =
  'touch-hit inline-flex min-w-0 max-w-full items-center gap-1 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg print:hidden';

/** The link back to the parent page, above a page's title. `as` for a link that is not Next's. */
export function BackLink({
  as: As = Link,
  className,
  children,
  ...props
}: {
  as?: React.ElementType;
  href: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <As className={cn(NAV_LINK, className)} {...props}>
      <ArrowLeftIcon className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">{children}</span>
    </As>
  );
}
