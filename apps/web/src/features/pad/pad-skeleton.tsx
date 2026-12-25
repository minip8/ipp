import { Skeleton } from '@/components/ui/skeleton';

export function PadSkeleton() {
  return (
    <div
      className="relative flex h-dvh flex-col overflow-hidden"
      role="status"
      aria-busy="true"
      aria-label="Loading the interview"
    >
      <div className="flex h-12 items-center gap-3 border-b border-border bg-surface px-3 lg:h-11">
        <Skeleton className="size-6" />
        <Skeleton className="h-4 w-40 max-lg:w-32" />
        <Skeleton className="ml-auto h-6 w-48 max-lg:w-24" />
      </div>
      <div className="hidden min-h-0 flex-1 lg:flex">
        <div className="w-1/4 space-y-3 border-r border-border bg-surface p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-3 w-4/6" />
        </div>
        <div className="flex flex-1 flex-col">
          <div className="h-9 border-b border-border bg-surface" />
          <div className="flex-1 bg-editor" />
          <div className="h-1/3 border-t border-border bg-surface" />
        </div>
        <div className="w-1/4 border-l border-border bg-surface" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:hidden">
        <div className="h-9 border-b border-border bg-surface" />
        <div className="flex-1 space-y-3 bg-surface p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-3 w-4/6" />
        </div>
        <div className="flex h-14 shrink-0 items-center justify-around border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <Skeleton className="size-5" />
              <Skeleton className="h-2 w-10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
