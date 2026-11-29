'use client';
/**
 * Number sequences: the play screen and the review. The terms sit in a stage of fixed height
 * with the missing one as an empty box; under it, five choices with free movement between the
 * sequences (`standard`), or an answer field with the mark of the last answer in a line of its
 * own (`sprint`). Nothing moves as one sequence gives way to the next.
 */
import {
  SEQUENCES_CLOCK_MS,
  SEQUENCES_COUNT,
  type SequencesResult,
  sequences,
} from '@ipp/contracts';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, MinusIcon, XIcon } from 'lucide-react';
import type * as React from 'react';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';
import {
  ChoiceButton,
  Countdown,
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
  answeredCount,
  asMode,
  FAMILY_LABEL,
  initRun,
  type Question,
  type RunAction,
  type RunState,
  resultOf,
  runningScore,
  runReducer,
  summarize,
  termText,
} from './logic';

/** The terms in a row, the missing one an empty box. */
function Terms({ q }: { q: Question }) {
  const spoken = q.shown.map((t) => (t ? termText(t) : 'blank')).join(', ');
  return (
    <ol
      className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2 sm:gap-x-3"
      aria-label={`Sequence: ${spoken}`}
      data-testid="seq-terms"
    >
      {q.shown.map((t, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: the terms of a sequence never reorder
          key={i}
          aria-hidden
          className={cn(
            'flex h-10 min-w-10 items-center justify-center rounded-md px-2 text-lg font-semibold tabular sm:h-14 sm:min-w-14 sm:px-3 sm:text-2xl',
            t
              ? 'border border-border bg-surface-2'
              : 'border-2 border-dashed border-accent/70 bg-accent-soft/30 text-accent-text',
          )}
          data-testid={t ? 'seq-term' : 'seq-blank'}
        >
          {t ? termText(t) : '?'}
        </li>
      ))}
    </ol>
  );
}

function Stage({ q }: { q: Question }) {
  return (
    <div className="flex h-36 flex-col items-center justify-center gap-3 text-center sm:h-48 sm:gap-4">
      <p className="text-sm text-fg-muted">
        {q.blank === q.shown.length - 1 ? 'What comes next?' : 'What is the missing term?'}
      </p>
      <Terms q={q} />
    </div>
  );
}

function Choices({ state, dispatch }: { state: RunState; dispatch: React.Dispatch<RunAction> }) {
  const q = state.deck[state.index] as Question;
  const given = state.given[state.index];
  const unanswered = state.deck.length - answeredCount(state);
  const at = state.index;
  return (
    <>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-5" data-testid="seq-options">
        {(q.optionTexts ?? []).map((o, k) => (
          <ChoiceButton
            key={o}
            keys={String(k + 1)}
            selected={given === o}
            onClick={() => dispatch({ type: 'choose', option: k })}
            data-testid={`seq-option-${k}`}
            className={cn(
              'col-span-2 min-h-11 sm:col-span-1 sm:min-h-14 sm:text-lg',
              // Three and two on a phone, the two centred.
              k === 3 && 'col-start-2 sm:col-start-auto',
            )}
          >
            {o}
          </ChoiceButton>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 items-center gap-2">
        <Button
          variant="secondary"
          className="h-11 justify-self-start"
          disabled={at === 0}
          onClick={() => dispatch({ type: 'prev', now: now() })}
          data-testid="seq-prev"
        >
          <ChevronLeftIcon aria-hidden />
          Previous
        </Button>
        <Button
          variant="ghost"
          className="h-11 justify-self-center"
          disabled={given === null}
          onClick={() => dispatch({ type: 'clear' })}
          data-testid="seq-clear"
        >
          Clear
        </Button>
        <Button
          variant="secondary"
          className="h-11 justify-self-end"
          disabled={at === state.deck.length - 1}
          onClick={() => dispatch({ type: 'next', now: now() })}
          data-testid="seq-next"
        >
          Next
          <ChevronRightIcon aria-hidden />
        </Button>
      </div>
      <nav
        aria-label="Sequences"
        className="mt-4 grid grid-cols-9 gap-1.5 sm:grid-cols-13"
        data-testid="seq-strip"
      >
        {state.deck.map((_, i) => {
          const done = state.given[i] !== null;
          return (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: the test's sequences never reorder
              key={i}
              type="button"
              aria-label={`Sequence ${i + 1}${done ? ', answered' : ''}`}
              aria-current={i === at ? 'step' : undefined}
              data-answered={done}
              onClick={() => dispatch({ type: 'go', index: i, now: now() })}
              className={cn(
                'touch-hit flex h-11 items-center justify-center rounded-md border text-sm font-medium tabular transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-9',
                done
                  ? 'border-accent/40 bg-accent-soft/50 text-fg'
                  : 'border-border bg-surface text-fg-muted hover:bg-surface-3',
                i === at && 'border-accent ring-2 ring-accent/50',
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </nav>
      <div className="mt-4 flex min-h-12 flex-wrap items-center justify-between gap-3">
        {state.confirming ? (
          <div
            className="flex w-full flex-wrap items-center justify-between gap-3 rounded-md border border-border-strong bg-surface-2 px-3 py-2"
            data-testid="seq-confirm"
          >
            <p className="text-sm">
              Finish now?{' '}
              <span className="text-fg-muted">
                {unanswered === 0
                  ? 'Every sequence has an answer.'
                  : `${unanswered} unanswered ${unanswered === 1 ? 'sequence scores' : 'sequences score'} 0.`}
              </span>
            </p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                className="h-11"
                onClick={() => dispatch({ type: 'cancel-finish' })}
              >
                Keep going
              </Button>
              <Button
                variant="primary"
                className="h-11"
                onClick={() => dispatch({ type: 'finish', now: now() })}
                data-testid="seq-finish-confirm"
              >
                Finish
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted max-sm:hidden">
              <span className="inline-flex items-center gap-1">
                <Kbd keys="1" />–<Kbd keys="5" /> choose
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd keys="←" />
                <Kbd keys="→" /> move
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd keys="Backspace" /> clear
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd keys="F" /> finish
              </span>
            </p>
            <Button
              variant="secondary"
              className="ml-auto h-11"
              onClick={() => dispatch({ type: 'ask-finish' })}
              data-testid="seq-finish"
            >
              Finish
            </Button>
          </>
        )}
      </div>
    </>
  );
}

function Typed({ state, dispatch }: { state: RunState; dispatch: React.Dispatch<RunAction> }) {
  const input = useRef<HTMLInputElement>(null);
  // The field keeps the focus from one sequence to the next.
  // biome-ignore lint/correctness/useExhaustiveDependencies: refocus when the sequence changes
  useEffect(() => {
    input.current?.focus();
  }, [state.index]);
  const keep = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();
  const last = state.last;
  const lastQ = last ? state.deck[last.index] : null;
  return (
    <>
      <form
        className="mx-auto flex w-full max-w-md items-stretch gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({ type: 'submit', now: now() });
        }}
      >
        <Button
          type="button"
          variant="secondary"
          className="h-12 w-12 shrink-0 text-lg"
          aria-label="Change the sign"
          onPointerDown={keep}
          onMouseDown={keep}
          onClick={() => dispatch({ type: 'sign' })}
          data-testid="seq-sign"
        >
          ±
        </Button>
        <input
          ref={input}
          // biome-ignore lint/a11y/noAutofocus: the run's one field, focused as it starts
          autoFocus
          type="text"
          inputMode="numeric"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="send"
          aria-label="The missing term"
          value={state.typed}
          onChange={(e) => dispatch({ type: 'type', text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 's' || e.key === 'S') {
              e.preventDefault();
              dispatch({ type: 'skip', now: now() });
            }
          }}
          className="h-12 min-w-0 flex-1 rounded-md border border-border-strong bg-surface px-3 text-center text-2xl font-medium tabular text-fg outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/40"
          data-testid="seq-input"
        />
        <Button type="submit" variant="primary" className="h-12 shrink-0" data-testid="seq-submit">
          Enter
        </Button>
      </form>
      <div className="mx-auto mt-3 flex w-full max-w-md items-center justify-between gap-3">
        <p className="flex items-center gap-3 text-xs text-fg-muted max-sm:hidden">
          <span className="inline-flex items-center gap-1">
            <Kbd keys="Enter" /> send
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd keys="S" /> skip
          </span>
        </p>
        <Button
          type="button"
          variant="ghost"
          className="ml-auto h-11"
          onPointerDown={keep}
          onMouseDown={keep}
          onClick={() => dispatch({ type: 'skip', now: now() })}
          data-testid="seq-skip"
        >
          Skip
        </Button>
      </div>
      <div
        className="mt-4 flex h-12 flex-col items-center justify-start gap-0.5 text-center"
        data-testid="seq-last"
      >
        {last && lastQ && (
          <>
            <Mark outcome={last.mark === 'blank' ? 'skipped' : last.mark}>
              {last.mark === 'right'
                ? `Right: ${lastQ.answerText}`
                : `${last.mark === 'wrong' ? 'Wrong' : 'Skipped'}: it was ${lastQ.answerText}`}
            </Mark>
            {last.mark !== 'right' && (
              <p className="max-w-full truncate text-xs text-fg-subtle">{lastQ.rule}</p>
            )}
          </>
        )}
      </div>
    </>
  );
}

function Play({ mode, seed, onOver }: PlayProps<SequencesResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const standard = state.mode === 'standard';
  useGameKeys((key, e) => {
    if (state.phase !== 'test') return false;
    const t = now();
    if (!standard) {
      // The field takes its own keys; these are for when it has lost the focus.
      if (e.target instanceof HTMLInputElement) return false;
      if (key === 'Enter') dispatch({ type: 'submit', now: t });
      else if (key === 's' || key === 'S') dispatch({ type: 'skip', now: t });
      else if (/^[\d/-]$/.test(key)) dispatch({ type: 'type', text: state.typed + key });
      else return false;
      return true;
    }
    if (e.target instanceof HTMLButtonElement && (key === 'Enter' || key === ' ')) return false;
    if (/^[1-5]$/.test(key)) dispatch({ type: 'choose', option: Number(key) - 1 });
    else if (key === 'ArrowRight') dispatch({ type: 'next', now: t });
    else if (key === 'ArrowLeft') dispatch({ type: 'prev', now: t });
    else if (key === 'Backspace' || key === 'Delete') dispatch({ type: 'clear' });
    else if (key === 'f' || key === 'F') dispatch({ type: 'ask-finish' });
    else if (key === 'Escape') dispatch({ type: 'cancel-finish' });
    else if (key === 'Enter')
      dispatch(state.confirming ? { type: 'finish', now: t } : { type: 'next', now: t });
    else return false;
    return true;
  });

  const q = state.deck[state.index] as Question;
  const count = state.deck.length;
  const testing = state.phase === 'test';
  return (
    <PlayFrame
      title={sequences.title}
      clock={{ remainingMs: state.secondsLeft * 1000, totalMs: SEQUENCES_CLOCK_MS[state.mode] }}
      status={
        state.phase === 'countdown'
          ? undefined
          : standard
            ? `Sequence ${state.index + 1} of ${count} · ${answeredCount(state)} answered`
            : `Sequence ${Math.min(state.index + 1, count)} of ${count}`
      }
      score={standard ? undefined : runningScore(state)}
      onStop={() => dispatch({ type: 'stop', now: now() })}
    >
      <div className="mt-4 sm:mt-8">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-36 sm:h-48" />
        ) : (
          <Stage q={q} />
        )}
      </div>
      <div className={cn('mt-2', !testing && 'pointer-events-none opacity-60')}>
        {standard ? (
          <Choices state={state} dispatch={dispatch} />
        ) : (
          <Typed state={state} dispatch={dispatch} />
        )}
      </div>
      <LiveRegion>
        {testing
          ? `Sequence ${state.index + 1}: ${q.shown.map((t) => (t ? termText(t) : 'blank')).join(', ')}.${
              !standard && state.last
                ? ` Last answer ${state.last.mark === 'blank' ? 'skipped' : state.last.mark}.`
                : ''
            }${state.confirming ? ' Finish now?' : ''}`
          : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Review({ mode, result }: { mode: string; result: SequencesResult }) {
  const m = asMode(mode);
  const s = summarize(result, m);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Right', value: s.right, note: '+1 each', tone: 'ok' },
            { label: 'Wrong', value: s.wrong, note: '−1 each', tone: 'bad' },
            {
              label: m === 'standard' ? 'Unanswered' : 'Skipped or left',
              value: s.blank,
              note: `of ${SEQUENCES_COUNT[m]}`,
            },
            {
              label: 'Per sequence',
              value: s.secondsEach === null ? '–' : `${Math.round(s.secondsEach)} s`,
              note: 'on average',
            },
          ]}
        />
      </div>
      <ReviewSection title={s.missed.length ? 'Missed and unanswered' : 'Every sequence right'}>
        {s.missed.length === 0 ? (
          <p className="text-fg-muted">No sequence missed or left.</p>
        ) : (
          <ul className="divide-y divide-border" data-testid="seq-missed">
            {s.missed.map((it) => (
              <li key={it.index} className="flex gap-3 py-2">
                {it.mark === 'wrong' ? (
                  <XIcon className="mt-0.5 size-3.5 shrink-0 text-bad" aria-label="Wrong" />
                ) : (
                  <MinusIcon
                    className="mt-0.5 size-3.5 shrink-0 text-fg-subtle"
                    aria-label="Left"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="text-xs text-fg-muted tabular">{it.index + 1}.</span>
                    <span className="font-medium tabular break-words">{it.terms}</span>
                  </p>
                  <p className="mt-0.5 text-fg-muted tabular">
                    <span className="text-ok-text">{it.answer}</span>
                    {it.given !== null && (
                      <>
                        {' · '}you gave <span className="text-bad-text">{it.given}</span>
                      </>
                    )}
                    {' · '}
                    {it.rule}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ReviewSection>
      <ReviewSection title="By family">
        <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2" data-testid="seq-families">
          {s.families.map((f) => (
            <li key={f.family} className="flex items-center gap-2">
              {f.right === f.total ? (
                <CheckIcon className="size-3.5 shrink-0 text-ok" aria-hidden />
              ) : (
                <XIcon className="size-3.5 shrink-0 text-bad" aria-hidden />
              )}
              <span className="min-w-0 flex-1 truncate">{FAMILY_LABEL[f.family]}</span>
              <span className="text-fg-muted tabular">
                {f.right} of {f.total}
              </span>
            </li>
          ))}
        </ul>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="seq-advice">
          {s.advice.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<SequencesResult>({
  spec: sequences,
  Play,
  Review,
  summarize(result, mode) {
    const s = summarize(result, mode);
    return `${s.right} right, ${s.wrong} wrong, ${s.blank} ${asMode(mode) === 'standard' ? 'unanswered' : 'skipped or left'}`;
  },
  // The answer field's keyboard, raised by the shell as Start is tapped.
  keyboard: (mode) => (asMode(mode) === 'sprint' ? 'numeric' : null),
  rules: (mode) =>
    asMode(mode) === 'sprint'
      ? [
          'Each sequence shows five to seven terms of a pattern. Type the term that comes next and press Enter; use ± for a negative.',
          'One at a time and no going back: 24 sequences in 12 minutes. Skip one you cannot see.',
          'A right answer scores 1, a wrong one costs 1, a skip scores 0.',
        ]
      : [
          'Each sequence shows five to seven terms of a pattern with one missing, usually the next. Pick it from five choices.',
          'Move freely between the 26 sequences, change or clear an answer, and press Finish when you are done. 25 minutes in all.',
          'Nothing is marked until the end. A right answer scores 1, a wrong one costs 1, one left blank scores 0.',
        ],
});
