import { cn } from '@/lib/utils';
import { Skeleton } from './ui/skeleton';

export function PageSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('mx-auto max-w-6xl px-4 py-8 sm:px-6', className)}
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      <Skeleton className="h-7 w-48" />
      <Skeleton className="mt-3 h-4 w-72" />
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    </div>
  );
}

/** For a navigation: blank at first, since a skeleton that is gone at once is only a flicker. */
export const LateSkeleton = () => (
  <PageSkeleton className="animate-fade-in [animation-delay:150ms] [animation-fill-mode:both]" />
);
