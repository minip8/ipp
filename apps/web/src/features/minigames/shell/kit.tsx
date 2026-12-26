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
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { formatClock } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAtStake, useStopQuestion } from './run-guard';

export const now = () => performance.now();

const LOW_TIME_MS = 10_000;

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
 * Ticks at the moment the game's next event is due. Left to the ticker, what the player answers
 * would come up to a tick late, and the delay would count as theirs.
 */
export function useTickAt(due: number | null, onTick: (now: number) => void) {
  useEffect(() => {
    if (due === null) return;
    // Rounded up: a timer drops the fraction, and a tick before the event does nothing.
    const wait = Math.max(0, Math.ceil(due - performance.now()));
    const id = window.setTimeout(() => onTick(performance.now()), wait);
    return () => window.clearTimeout(id);
  }, [due, onTick]);
}

export function useReportOver<S extends { phase: string }, R>(
  state: S,
  resultOf: (s: S) => R,
  onOver: (r: R) => void,
) {
  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, resultOf, onOver]);
  useAtStake(() => state.phase !== 'over' && resultOf(state) !== null);
}

export function useKeepFocus(input: RefObject<HTMLInputElement | null>, on = true) {
  useLayoutEffect(() => {
    if (!on) return;
    input.current?.focus({ preventScroll: true });
    const keep = (e: Event) => {
      if (e.target !== input.current) e.preventDefault();
    };
    document.addEventListener('pointerdown', keep);
    document.addEventListener('mousedown', keep);
    return () => {
      document.removeEventListener('pointerdown', keep);
      document.removeEventListener('mousedown', keep);
    };
  }, [input, on]);
}

const SHAKE: Keyframe[] = [0, -6, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` }));

export function useShake(field: RefObject<HTMLElement | null>, count: number) {
  useEffect(() => {
    if (count === 0 || !field.current?.animate) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    field.current.animate(SHAKE, { duration: 260, easing: 'ease-out' });
  }, [field, count]);
}

const pressesFocused = (e: KeyboardEvent) =>
  (e.key === 'Enter' || e.key === ' ') &&
  e.target instanceof Element &&
  e.target.matches('button:focus-visible, a[href]:focus-visible');

/**
 * Enter and Space belong to the button or link the player reached with the keyboard, not to the
 * game. `own` holds the exceptions, buttons whose keys the game takes itself: the browser clicks
 * on Space only as the key comes up, too late for a timed press.
 */
export function useGameKeys(
  onKey: (key: string, e: KeyboardEvent) => boolean | undefined,
  own?: RefObject<HTMLElement | null>,
) {
  const handler = useRef(onKey);
  useEffect(() => {
    handler.current = onKey;
  });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      // The keys of a dialog or menu open over the game are its own.
      if (e.target instanceof Element && e.target.closest('[role="dialog"], [role="menu"]')) return;
      const pressing = pressesFocused(e);
      if (e.repeat) {
        // The browser clicks a button again for every repeat of a held Enter.
        if (pressing && e.key === 'Enter') e.preventDefault();
        return;
      }
      if (pressing && !own?.current?.contains(e.target as Element)) return;
      if (handler.current(e.key, e)) e.preventDefault();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [own]);
}

interface FrameClock {
  remainingMs: number;
  totalMs: number;
}

/** Below this a phone's keyboard is open, or the phone lies on its side. */
const SHORT_PX = 500;

/**
 * Marks the page while a run has little height to play in, for the `short-run:` styles, with that
 * height as `--run-h`. A media query cannot tell: browsers lay the keyboard over the page and
 * shrink only the visual viewport.
 */
export function useShortScreen() {
  useLayoutEffect(() => {
    const view = window.visualViewport;
    const root = document.documentElement;
    const measure = () => {
      // Pinching in makes the visual viewport smaller too.
      const height = view ? view.height * view.scale : window.innerHeight;
      root.toggleAttribute('data-short-run', height < SHORT_PX);
      root.style.setProperty('--run-h', `${Math.round(height)}px`);
    };
    measure();
    const target = view ?? window;
    target.addEventListener('resize', measure);
    return () => {
      target.removeEventListener('resize', measure);
      root.removeAttribute('data-short-run');
      root.style.removeProperty('--run-h');
    };
  }, []);
}

/**
 * The play screen every game is built on: a top line with the clock (when the game has one),
 * where the run is ("Sequence 3 · 5 digits"), the running score (when it shows one) and Stop;
 * a bar for the clock or the progress; then the game. Text is not selectable, so fast taps and
 * drags never select the page.
 *
 * Escape is Stop, unless the game has something to close first (`onEscape`). In a long run that
 * holds answers Stop asks first, here or, with `asksItself`, in the game.
 */
export function PlayFrame({
  title,
  status,
  clock,
  progress,
  score,
  onStop,
  onEscape,
  asksItself,
  wide,
  children,
}: {
  title: string;
  status?: React.ReactNode;
  clock?: FrameClock;
  progress?: number;
  score?: number;
  onStop: () => void;
  onEscape?: () => void;
  asksItself?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const seconds = clock ? Math.ceil(clock.remainingMs / 1000) : 0;
  const bar = clock ? clock.remainingMs / clock.totalMs : progress;
  const { request, question } = useStopQuestion(onStop);
  useShortScreen();
  const stop = asksItself ? onStop : request;
  useGameKeys((key) => {
    if (key !== 'Escape') return false;
    (onEscape ?? stop)();
    return true;
  });
  // A click must not leave focus on a button, or the game's Enter and Space would press it again.
  const keepFocus = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('button')) e.preventDefault();
  };
  return (
    <section
      aria-label={`${title} run`}
      data-testid="mg-play"
      className={cn(
        'mx-auto px-4 pt-4 pb-[calc(1.5rem_+_env(safe-area-inset-bottom))] select-none short-run:pt-2 short-run:pb-2 sm:px-6 sm:pt-10',
        wide ? 'max-w-4xl' : 'max-w-2xl',
      )}
      onMouseDown={keepFocus}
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
        {question ?? (
          <>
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
              onClick={stop}
              aria-keyshortcuts="Escape"
              data-testid="mg-stop"
            >
              Stop
              <Kbd keys="Escape" className="max-sm:hidden" aria-hidden />
            </Button>
          </>
        )}
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
        {bar !== undefined && (
          <div
            data-bar
            className="h-full rounded-full bg-accent/70"
            style={{ width: `${Math.max(0, Math.min(1, bar)) * 100}%` }}
          />
        )}
      </div>
      {children}
    </section>
  );
}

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

/**
 * The heading of a finished run, which takes focus as it appears. A button there would be pressed
 * by the last answer's Enter or Space, still on its way, and the run's review would be gone; nor
 * may that Space scroll the score out of view.
 */
export function ResultHeading({ className, children, ...props }: React.ComponentProps<'h2'>) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <h2
      ref={heading}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === ' ') e.preventDefault();
      }}
      className={cn('outline-none', className)}
      {...props}
    >
      {children}
    </h2>
  );
}

export function LiveRegion({ children }: { children: React.ReactNode }) {
  return (
    <p className="sr-only" aria-live="polite" data-testid="mg-live">
      {children}
    </p>
  );
}

export type Outcome = 'right' | 'wrong' | 'skipped';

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

export function ChoiceButton({
  keys,
  tone,
  selected,
  className,
  children,
  ...props
}: React.ComponentProps<'button'> & {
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

/**
 * A choice whose timing counts: a pointer press answers as it goes down, the moment it is meant.
 * A click with no pointer behind it (a screen reader, Enter on the focused button) answers too.
 */
export function PressButton({
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof ChoiceButton>, 'onClick' | 'onPointerDown'> & {
  onPress: () => void;
}) {
  return <ChoiceButton {...props} {...pressHandlers(onPress)} />;
}

export const pressHandlers = (onPress: () => void) => ({
  onPointerDown: (e: React.PointerEvent) => {
    if (e.button === 0) onPress();
  },
  onClick: (e: React.MouseEvent) => {
    if (e.detail === 0) onPress();
  },
});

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

interface ReviewStat {
  label: string;
  value: string | number;
  note?: string;
  tone?: 'ok' | 'bad';
}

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

export function ReviewSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border">
      <h3 className="px-4 pt-3 text-xs font-medium text-fg-muted sm:px-5">{title}</h3>
      <div className="px-4 pt-2 pb-4 text-sm sm:px-5">{children}</div>
    </section>
  );
}

const FOLD_AT = 5;

/** A list of a review that may run to dozens of items: the first few, and the rest on request. */
export function FoldList<T>({
  items,
  ordered,
  className,
  testId,
  children,
}: {
  items: readonly T[];
  ordered?: boolean;
  className?: string;
  testId?: string;
  /** Renders an item as a keyed `li`. */
  children: (item: T, index: number) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const List = ordered ? 'ol' : 'ul';
  // Folding a single item away would save nothing.
  const folds = items.length > FOLD_AT + 1;
  return (
    <>
      <List className={className} data-testid={testId}>
        {(folds && !open ? items.slice(0, FOLD_AT) : items).map(children)}
      </List>
      {folds && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3 max-sm:h-10 max-sm:w-full"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Show fewer' : `Show all ${items.length}`}
        </Button>
      )}
    </>
  );
}
