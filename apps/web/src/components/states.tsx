'use client';
import { AlertTriangleIcon, ClockIcon, LockIcon, RotateCwIcon, WifiOffIcon } from 'lucide-react';
import type * as React from 'react';
import { useEffect, useState } from 'react';
import { ApiRequestError, errorMessage, formatRetry, retryLabel, sentence } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}
    >
      {Icon && (
        <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-surface-2 text-fg-subtle">
          <Icon className="size-5" />
        </div>
      )}
      <p className="text-base font-medium text-fg">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-fg-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const secondsTo = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / 1000));

export function useRetryCountdown(err: unknown) {
  const until = err instanceof ApiRequestError && err.isRateLimited ? err.retryAt : undefined;
  const [left, setLeft] = useState(() => (until ? secondsTo(until) : 0));
  useEffect(() => {
    if (!until) return;
    const tick = () => {
      const s = secondsTo(until);
      setLeft(s);
      if (s === 0) clearInterval(t);
    };
    const t = setInterval(tick, 500);
    tick();
    return () => clearInterval(t);
  }, [until]);
  return until ? left : 0;
}

/** How long a rate limit still lasts, as a sentence. Counted down on screen, but read out once. */
export function RetryNote({ error, can = 'You can try again' }: { error: unknown; can?: string }) {
  const wait = useRetryCountdown(error);
  return (
    <span aria-live="off">
      {can} {wait > 0 ? `in ${formatRetry(wait)}` : 'now'}.
    </span>
  );
}

/** `errorMessage` for text that stays on the page. */
function ErrorText({ error }: { error: unknown }) {
  if (error instanceof ApiRequestError && error.isRateLimited && error.retryAt)
    return (
      <>
        {sentence(error.message)} <RetryNote error={error} />
      </>
    );
  return errorMessage(error);
}

const isQuantInterviewGuard = (e: unknown) =>
  e instanceof ApiRequestError && e.code === 'in_quant_interview';
const QUANT_GUARD_TITLE = 'Answers are hidden during your interview';
const QUANT_GUARD_TEXT =
  'You are the candidate in a quant interview that is still going, so the quiz keeps its answers and explanations to itself until it ends. You can still browse the questions. Once the interview is over, everything is back.';

export function ErrorState({
  error,
  onRetry,
  title,
  className,
  compact,
}: {
  error: unknown;
  onRetry?: () => void;
  title?: string;
  className?: string;
  compact?: boolean;
}) {
  const wait = useRetryCountdown(error);
  if (isQuantInterviewGuard(error))
    return (
      <div
        role="status"
        data-testid="quant-interview-guard"
        className={cn(
          'flex flex-col items-center justify-center text-center',
          compact ? 'px-4 py-6' : 'px-6 py-12',
          className,
        )}
      >
        <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-surface-2 text-fg-subtle">
          <LockIcon className="size-5" />
        </div>
        <p className="text-base font-medium text-fg">{QUANT_GUARD_TITLE}</p>
        <p className="mt-1 max-w-sm text-sm text-fg-muted">{QUANT_GUARD_TEXT}</p>
        {onRetry && (
          <Button className="mt-4" size="sm" onClick={onRetry}>
            <RotateCwIcon /> Check again
          </Button>
        )}
      </div>
    );
  const isNetwork = error instanceof ApiRequestError && error.status === 0;
  const isRate = error instanceof ApiRequestError && error.isRateLimited;
  const Icon = isNetwork ? WifiOffIcon : isRate ? ClockIcon : AlertTriangleIcon;
  const heading =
    title ??
    (isNetwork
      ? 'Could not reach the server'
      : isRate
        ? 'Slow down a little'
        : error instanceof ApiRequestError && error.isNotFound
          ? 'Not found'
          : 'Something went wrong');
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'px-4 py-6' : 'px-6 py-12',
        className,
      )}
    >
      <div
        className={cn(
          'mb-3 flex size-10 items-center justify-center rounded-lg',
          isRate ? 'bg-warn-soft text-warn-text' : 'bg-bad-soft text-bad-text',
        )}
      >
        <Icon className="size-5" />
      </div>
      <p className="text-base font-medium text-fg">{heading}</p>
      <p className="mt-1 max-w-sm text-sm text-fg-muted">
        {isNetwork ? 'Check your connection and try again.' : <ErrorText error={error} />}
      </p>
      {onRetry && (
        <Button className="mt-4" size="sm" onClick={onRetry} aria-disabled={wait > 0}>
          <RotateCwIcon />
          {wait > 0 ? retryLabel(wait) : 'Try again'}
        </Button>
      )}
    </div>
  );
}

export function InlineError({
  error,
  id,
  className,
  children,
}: {
  error: unknown;
  /** For the field it is about, which names it in `aria-describedby`. */
  id?: string;
  className?: string;
  /** What to do about it, after the message. */
  children?: React.ReactNode;
}) {
  if (!error) return null;
  if (isQuantInterviewGuard(error))
    return (
      <p
        role="status"
        data-testid="quant-interview-guard"
        className={cn(
          'flex items-start gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-sm text-fg-muted',
          className,
        )}
      >
        <LockIcon className="mt-0.5 size-4 shrink-0 text-fg-subtle" />
        <span>
          <span className="font-medium text-fg">{QUANT_GUARD_TITLE}.</span> {QUANT_GUARD_TEXT}
        </span>
      </p>
    );
  return (
    <p
      id={id}
      role="alert"
      className={cn(
        'flex items-start gap-2 rounded-md border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad-text',
        className,
      )}
    >
      <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
      <span>
        <ErrorText error={error} />
        {children && <> {children}</>}
      </span>
    </p>
  );
}

/** One line for a part of the page that failed to load, where the rest can still be used. */
export function LoadErrorLine({
  children,
  onRetry,
  className,
}: {
  children: React.ReactNode;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      data-testid="load-error"
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad-text',
        className,
      )}
    >
      <AlertTriangleIcon className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
      <Button size="xs" onClick={onRetry} className="max-sm:h-9">
        <RotateCwIcon /> Try again
      </Button>
    </div>
  );
}
