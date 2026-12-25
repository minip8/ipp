'use client';
import { ArrowRightIcon, PlayIcon } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';
import { LiveRegion, Mark, type Outcome, useGameKeys, useShortScreen } from './kit';
import { PRACTICE_ITEMS } from './logic';

/**
 * A few items of a game with no clock, each marked and explained before the next. Nothing of it
 * is recorded, so it reports no result.
 */
export interface PracticeProps {
  mode: string;
  seed: number;
  /** On to a run that counts. */
  onStart: () => void;
  onLeave: () => void;
}

export function PracticeFrame({
  title,
  index,
  spoken,
  mark,
  wide,
  onNext,
  onStart,
  onLeave,
  children,
}: {
  title: string;
  index: number;
  /** The item in words. */
  spoken: string;
  /** Once the item is answered. */
  mark: { outcome: Outcome; text: string; why?: ReactNode } | null;
  wide?: boolean;
  onNext: () => void;
  onStart: () => void;
  onLeave: () => void;
  children: ReactNode;
}) {
  const last = index >= PRACTICE_ITEMS - 1;
  const answered = mark !== null;
  const verdict = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (answered) verdict.current?.scrollIntoView({ block: 'nearest' });
  }, [answered]);
  useShortScreen();
  const next = () => {
    window.scrollTo(0, 0);
    onNext();
  };
  useGameKeys((key) => {
    if (key === 'Escape') onLeave();
    else if (key === 'Enter' && mark) (last ? onStart : next)();
    else return false;
    return true;
  });
  return (
    <section
      aria-label={`${title} practice`}
      data-testid="mg-practice"
      className={cn(
        'mx-auto px-4 pt-4 pb-[calc(1.5rem_+_env(safe-area-inset-bottom))] select-none short-run:pt-2 sm:px-6 sm:pt-10',
        wide ? 'max-w-4xl' : 'max-w-2xl',
      )}
      onMouseDown={(e) => {
        // As in a run: Enter and Space must not press the last button clicked again.
        if ((e.target as Element).closest('button')) e.preventDefault();
      }}
    >
      <h1 className="sr-only">{title}</h1>
      <div className="flex min-h-8 items-center gap-4">
        <p className="min-w-0 truncate text-sm text-fg-muted">
          <span className="font-medium text-fg">Practice</span> · {index + 1} of {PRACTICE_ITEMS} ·
          no clock, not recorded
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto max-sm:h-9"
          onClick={onLeave}
          aria-keyshortcuts="Escape"
        >
          Leave
          <Kbd keys="Escape" className="max-sm:hidden" aria-hidden />
        </Button>
      </div>
      {children}
      {mark && (
        <div
          ref={verdict}
          className="mt-4 scroll-mb-4 rounded-lg border border-border bg-surface p-4"
          data-testid="mg-practice-mark"
        >
          <Mark outcome={mark.outcome}>{mark.text}</Mark>
          {mark.why && <div className="mt-1.5 text-sm text-fg-muted">{mark.why}</div>}
          <div className="mt-4 flex flex-wrap gap-2">
            {last ? (
              <>
                <Button variant="primary" size="lg" onClick={onStart}>
                  <PlayIcon />
                  Start the test
                </Button>
                <Button variant="secondary" size="lg" onClick={onLeave}>
                  Back to setup
                </Button>
              </>
            ) : (
              <Button variant="primary" size="lg" onClick={next}>
                Next
                <ArrowRightIcon />
              </Button>
            )}
          </div>
        </div>
      )}
      <LiveRegion>{mark ? `${mark.text}.` : spoken}</LiveRegion>
    </section>
  );
}
