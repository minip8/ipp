'use client';
/**
 * What every game's play screen and review are built from, so the games look and behave as one:
 * the frame with its clock, status, score and Stop; the 3-2-1 countdown; a ticker and a key
 * listener; large choice buttons and a digit keypad that work under a thumb; and the review's
 * stat grid. Time is always `performance.now()` handed to a pure reducer, never counted ticks
 * (the browser tests drive it with a fake clock).
 */
import { CheckIcon, MinusIcon, TimerIcon, XIcon } from 'lucide-react';
import type * as React from 'react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { formatClock } from '@/lib/format';
import { cn } from '@/lib/utils';

export const now = () => performance.now();

/** The clock turns to a warning colour for the last seconds. */
const LOW_TIME_MS = 10_000;

/**
 * Calls `onTick(now)` every `everyMs` and when the tab comes back. Pass a stable function (a
 * `useCallback` around `dispatch({ type: 'tick', now })`): the reducer decides what the time
 * means, and returns the same state when nothing it shows has changed.
 */
export function useTicker(onTick: (now: number) => void, everyMs = 100) {
  useEffect(() => {
    const tick = () => onTick(performance.now());
    const id = window.setInterval(tick, everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [onTick, everyMs]);
}

/**
 * Key presses anywhere on the page, for games played from the keyboard (arrows, digits, Enter).
 * Held keys and chords with Ctrl, Alt or Cmd are left alone. Return true from the handler when
 * the key was used, and its default (scrolling on arrows and Space) is prevented.
 */
export function useGameKeys(onKey: (key: string, e: KeyboardEvent) => boolean | undefined) {
  const handler = useRef(onKey);
  useEffect(() => {
    handler.current = onKey;
  });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (handler.current(e.key, e)) e.preventDefault();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
}

export interface FrameClock {
  remainingMs: number;
  totalMs: number;
}

/**
 * The play screen every game is built on: a top line with the clock (when the game has one),
 * where the run is ("Sequence 3 · 5 digits"), the running score (when it shows one) and Stop;
 * a bar for the clock or the progress; then the game. Text is not selectable, so fast taps and
 * drags never select the page.
 */
export function PlayFrame({
  title,
  status,
  clock,
  progress,
  score,
  onStop,
  wide,
  children,
}: {
  title: string;
  /** Where the run is, in a few words. */
  status?: React.ReactNode;
  clock?: FrameClock;
  /** 0 to 1, for a game with no clock (the bar shows the clock when there is one). */
  progress?: number;
  score?: number;
  onStop: () => void;
  /** A game that needs the room (a board, two columns). */
  wide?: boolean;
  children: React.ReactNode;
}) {
  const seconds = clock ? Math.ceil(clock.remainingMs / 1000) : 0;
  const bar = clock ? clock.remainingMs / clock.totalMs : progress;
  return (
    <section
      aria-label={`${title} run`}
      data-testid="mg-play"
      className={cn(
        'mx-auto px-4 pt-4 pb-[calc(1.5rem_+_env(safe-area-inset-bottom))] select-none sm:px-6 sm:pt-10',
        wide ? 'max-w-4xl' : 'max-w-2xl',
      )}
    >
      <h1 className="sr-only">{title}</h1>
      <div className="flex min-h-8 items-center gap-4">
        {clock && (
          <div
            role="timer"
            aria-label="Time left"
            data-testid="mg-clock"
            className={cn(
              'flex items-center gap-1.5 text-lg font-semibold tabular',
              clock.remainingMs <= LOW_TIME_MS && 'text-warn-text',
            )}
          >
            <TimerIcon className="size-4 text-fg-subtle" aria-hidden />
            {formatClock(seconds)}
          </div>
        )}
        {status != null && (
          <p className="min-w-0 truncate text-sm text-fg-muted" data-testid="mg-status">
            {status}
          </p>
        )}
        {score !== undefined && (
          <div className="flex items-baseline gap-1.5 text-sm text-fg-muted">
            Score
            <span data-testid="mg-score" className="text-lg font-semibold text-fg tabular">
              {score}
            </span>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto max-sm:h-9"
          onClick={onStop}
          data-testid="mg-stop"
        >
          Stop
        </Button>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        {bar !== undefined && (
          <div
            className="h-full rounded-full bg-accent/70"
            style={{ width: `${Math.max(0, Math.min(1, bar)) * 100}%` }}
          />
        )}
      </div>
      {children}
    </section>
  );
}

/** The 3-2-1 before a run, in the place the game's first screen will take. */
export function Countdown({ digit, className }: { digit: number; className?: string }) {
  return (
    <div
      className={cn('flex h-56 flex-col items-center justify-center text-center', className)}
      data-testid="mg-countdown"
    >
      <p className="text-sm text-fg-muted">Get ready</p>
      <p className="mt-2 text-[3.25rem] leading-tight font-semibold tracking-tight text-accent-text tabular">
        {digit}
      </p>
    </div>
  );
}

/** What is said to a screen reader as the run moves on (one polite live region per game). */
export function LiveRegion({ children }: { children: React.ReactNode }) {
  return (
    <p className="sr-only" aria-live="polite" data-testid="mg-live">
      {children}
    </p>
  );
}

export type Outcome = 'right' | 'wrong' | 'skipped';

/** The mark of the last answer, in a line of fixed height under the game. */
export function Mark({ outcome, children }: { outcome: Outcome; children?: React.ReactNode }) {
  const Icon = outcome === 'right' ? CheckIcon : outcome === 'wrong' ? XIcon : MinusIcon;
  return (
    <span
      className="inline-flex min-w-0 items-center gap-1.5 text-sm text-fg-muted"
      data-outcome={outcome}
      data-testid="mg-mark"
    >
      <Icon
        className={cn(
          'size-4 shrink-0',
          outcome === 'right' ? 'text-ok' : outcome === 'wrong' ? 'text-bad' : 'text-fg-subtle',
        )}
        strokeWidth={2.5}
        aria-hidden
      />
      <span className="truncate">
        {children ?? (outcome === 'right' ? 'Right' : outcome === 'wrong' ? 'Wrong' : 'Skipped')}
      </span>
    </span>
  );
}

/**
 * A large answer button: a choice among a few, with the key that also picks it. `tone` marks it
 * after the answer (the right one, the wrong pick).
 */
export function ChoiceButton({
  keys,
  tone,
  selected,
  className,
  children,
  ...props
}: React.ComponentProps<'button'> & {
  /** The key that picks it, shown on wider screens ("1", "Left"). */
  keys?: string;
  tone?: 'right' | 'wrong';
  selected?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'touch-hit relative flex min-h-12 items-center justify-center gap-2 rounded-md border px-3 py-2 text-base font-medium tabular transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none',
        tone === 'right'
          ? 'border-ok/60 bg-ok-soft text-ok-text'
          : tone === 'wrong'
            ? 'border-bad/60 bg-bad-soft text-bad-text'
            : selected
              ? 'border-accent/60 bg-accent-soft/40 text-fg'
              : 'border-border-strong bg-surface text-fg hover:bg-surface-3 disabled:opacity-60',
        className,
      )}
      {...props}
    >
      {children}
      {keys && <Kbd keys={keys} className="absolute top-1.5 right-1.5 max-sm:hidden" aria-hidden />}
    </button>
  );
}

/** Digits under a thumb, for games answered in numbers (the keyboard works as well). */
export function Keypad({
  onDigit,
  onBackspace,
  onEnter,
  disabled,
  enterLabel = 'Enter',
}: {
  onDigit: (d: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
  disabled?: boolean;
  enterLabel?: string;
}) {
  const key =
    'touch-hit flex h-12 items-center justify-center rounded-md border border-border-strong bg-surface text-lg font-medium tabular transition-colors hover:bg-surface-3 active:bg-surface-3 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  return (
    <div className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2" data-testid="mg-keypad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button
          key={d}
          type="button"
          className={key}
          disabled={disabled}
          onClick={() => onDigit(d)}
        >
          {d}
        </button>
      ))}
      <button
        type="button"
        className={cn(key, 'text-sm text-fg-muted')}
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Delete the last digit"
      >
        Delete
      </button>
      <button type="button" className={key} disabled={disabled} onClick={() => onDigit('0')}>
        0
      </button>
      <button
        type="button"
        className={cn(key, 'border-accent/50 bg-accent-soft/40 text-sm')}
        disabled={disabled}
        onClick={onEnter}
      >
        {enterLabel}
      </button>
    </div>
  );
}

export interface ReviewStat {
  label: string;
  value: string | number;
  /** A word or two under the value. */
  note?: string;
  tone?: 'ok' | 'bad';
}

/** The numbers of a finished run, in a row (two columns on a phone). */
export function ReviewStats({ stats }: { stats: ReviewStat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4" data-testid="mg-review-stats">
      {stats.map((s) => (
        <div key={s.label} className="min-w-0">
          <dt className="flex items-center gap-1.5 text-xs text-fg-muted">
            {s.tone && (
              <span
                aria-hidden
                className={cn('size-1.5 rounded-full', s.tone === 'ok' ? 'bg-ok' : 'bg-bad')}
              />
            )}
            {s.label}
          </dt>
          <dd className="mt-0.5 text-lg font-semibold tabular">{s.value}</dd>
          {s.note && <dd className="text-xs text-fg-muted">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** A titled block of the review, under the stats: a table, a list, a paragraph of advice. */
export function ReviewSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border">
      <h3 className="px-4 pt-3 text-xs font-medium text-fg-muted sm:px-5">{title}</h3>
      <div className="px-4 pt-2 pb-4 text-sm sm:px-5">{children}</div>
    </section>
  );
}
