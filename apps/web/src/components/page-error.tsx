'use client';
import { AlertTriangleIcon, RotateCwIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { isChunkError } from '@/lib/chunk-error';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';

/** What an `error.tsx` is given by the framework. */
export interface PageErrorProps {
  error: unknown;
  retry: () => void;
}

export function PageError({ error, retry, className }: PageErrorProps & { className?: string }) {
  useEffect(() => console.error(error), [error]);
  const chunk = isChunkError(error);
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className ?? 'min-h-[60vh]',
      )}
    >
      <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-bad-soft text-bad-text">
        <AlertTriangleIcon className="size-5" aria-hidden />
      </div>
      <h1 className="text-base font-medium">
        {chunk ? 'Part of this page did not load' : 'This page ran into a problem'}
      </h1>
      <p className="mt-1 max-w-sm text-sm text-fg-muted">
        {chunk
          ? 'Check your connection, then try again.'
          : 'Try again. If it keeps happening, go back to your interviews.'}
      </p>
      <div className="mt-4 flex gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={() => (chunk ? window.location.reload() : retry())}
        >
          <RotateCwIcon /> Try again
        </Button>
        <Button asChild size="sm">
          <Link href="/dashboard">Your interviews</Link>
        </Button>
      </div>
    </div>
  );
}
