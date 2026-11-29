'use client';
/**
 * Digit span: the play screen and the review. The screen has one stage of fixed height (the
 * countdown, the digit being shown, the answer being typed, the mark), so nothing moves as the
 * run goes from one to the next; digits come from the keyboard or the keypad under it.
 */
import { type DigitSpanResult, digitSpan } from '@ipp/contracts';
import { CheckIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { cn } from '@/lib/utils';
import {
  Countdown,
  Keypad,
  LiveRegion,
  Mark,
  now,
  PlayFrame,
  ReviewSection,
  ReviewStats,
  useGameKeys,
  useTicker,
} from '../shell/kit';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  firstDifference,
  initRun,
  lastTrial,
  RECALL_PROMPT,
  resultOf,
  runReducer,
  summarize,
  visibleDigit,
} from './logic';

function Play({ mode, seed, onOver }: PlayProps<DigitSpanResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  useGameKeys((key) => {
    if (/^\d$/.test(key)) dispatch({ type: 'digit', digit: key });
    else if (key === 'Backspace') dispatch({ type: 'backspace' });
    else if (key === 'Enter') dispatch({ type: 'submit', now: now() });
    else return false;
    return true;
  });

  const recalling = state.phase === 'recall';
  const digit = visibleDigit(state);
  const last = lastTrial(state);
  const review = state.phase === 'feedback' && last ? summarize({ trials: [last] }, mode) : null;
  const marked = review?.trials[0];
  const sequence = state.trials.length + (state.phase === 'feedback' ? 0 : 1);

  return (
    <PlayFrame
      title={digitSpan.title}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Sequence ${sequence} · ${state.shown.length} digits`
      }
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-6 sm:mt-10">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} />
        ) : (
          <div className="flex h-56 flex-col items-center justify-center text-center">
            {state.phase === 'showing' && (
              <>
                <p className="text-sm text-fg-muted">Remember the digits</p>
                <p
                  className="mt-2 h-24 text-[5rem] leading-none font-semibold tracking-tight tabular"
                  data-testid="span-digit"
                >
                  {digit}
                </p>
              </>
            )}
            {recalling && (
              <>
                <p className="text-sm text-fg-muted" data-testid="span-prompt">
                  {RECALL_PROMPT[mode]}
                </p>
                <p
                  className={cn(
                    'mt-3 flex h-14 w-full max-w-sm items-center justify-center rounded-md border border-border-strong bg-surface px-3 text-3xl font-medium tracking-[0.2em] tabular',
                    !state.typed && 'text-fg-subtle',
                  )}
                  data-testid="span-typed"
                >
                  {state.typed || '·'.repeat(state.shown.length)}
                </p>
              </>
            )}
            {marked && (
              <div data-testid="span-feedback" className="space-y-2">
                <div className="flex justify-center">
                  <Mark outcome={marked.correct ? 'right' : 'wrong'}>
                    {marked.correct ? 'Right' : 'Not quite'}
                  </Mark>
                </div>
                <p className="text-3xl font-medium tracking-[0.2em] tabular">{marked.expected}</p>
                {!marked.correct && (
                  <p className="text-sm text-fg-muted tabular">
                    You typed <span className="tracking-[0.15em]">{marked.typed}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="mt-4">
        <Keypad
          disabled={!recalling}
          onDigit={(d) => dispatch({ type: 'digit', digit: d })}
          onBackspace={() => dispatch({ type: 'backspace' })}
          onEnter={() => dispatch({ type: 'submit', now: now() })}
        />
      </div>
      <LiveRegion>
        {recalling
          ? `${RECALL_PROMPT[mode]}.`
          : marked
            ? `${marked.correct ? 'Right' : 'Wrong'}: ${[...marked.expected].join(' ')}.`
            : state.phase === 'showing'
              ? `Sequence of ${state.shown.length} digits.`
              : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Review({ mode, result }: { mode: string; result: DigitSpanResult }) {
  const s = summarize(result, mode);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Span', value: s.span, note: 'longest recalled' },
            { label: 'Sequences', value: s.trials.length },
            { label: 'Recalled', value: s.recalled, tone: 'ok' },
            { label: 'Missed', value: s.trials.length - s.recalled, tone: 'bad' },
          ]}
        />
      </div>
      <ReviewSection title="Each sequence">
        <ul className="divide-y divide-border" data-testid="span-trials">
          {s.trials.map((t, i) => {
            const cut = firstDifference(t.expected, t.typed);
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's trials never reorder
              <li key={i} className="flex items-baseline gap-3 py-1.5 tabular">
                {t.correct ? (
                  <CheckIcon className="size-3.5 shrink-0 self-center text-ok" aria-label="Right" />
                ) : (
                  <XIcon className="size-3.5 shrink-0 self-center text-bad" aria-label="Wrong" />
                )}
                <span className="w-16 shrink-0 text-xs text-fg-muted">{t.shown.length} digits</span>
                <span className="min-w-0 font-medium tracking-[0.12em] break-all">
                  {t.expected}
                </span>
                {!t.correct && (
                  <span className="min-w-0 tracking-[0.12em] break-all text-fg-muted">
                    <span className="sr-only">You typed </span>
                    {t.typed.slice(0, cut)}
                    <span className="text-bad-text underline decoration-bad/60 underline-offset-4">
                      {t.typed.slice(cut) || '–'}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <p className="text-fg-muted">
          {s.span >= 9
            ? 'A span of nine or more is well above the usual seven or so: you are grouping the digits. Try a harder mode.'
            : mode === 'forward'
              ? 'Most people hold about seven digits. Group them as they appear, in threes or fours, and rehearse the groups, not the digits.'
              : mode === 'reverse'
                ? 'Reverse spans run a digit or two shorter than forward ones. Hold the digits in small groups and read each group back to front, last group first.'
                : 'Sorting is easier with a running count: keep the digits in order as each arrives, and note any that repeat.'}
        </p>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<DigitSpanResult>({
  spec: digitSpan,
  Play,
  Review,
  summarize(result, mode) {
    const s = summarize(result, mode);
    return `${s.recalled} of ${s.trials.length} sequences recalled`;
  },
  rules: (mode) => [
    'Digits appear one at a time, about one a second. Nothing to type until they stop.',
    mode === 'reverse'
      ? 'Then type them back in reverse order, last digit first, and press Enter.'
      : mode === 'sorted'
        ? 'Then type them back sorted from lowest to highest, repeats included, and press Enter.'
        : 'Then type them back in the same order and press Enter.',
    'A sequence you recall adds a digit to the next one. Two misses at one length end the run.',
    'Your score is your span: the longest sequence you recalled.',
  ],
});
