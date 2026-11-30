'use client';
/**
 * Quick estimates: the play screen and the review. One stage of fixed height holds the item (its
 * rule and kind above, the question below), then the field, a row of keys for the suffixes a
 * phone's number pad lacks, the line where the reading of the draft, a note or the last mark
 * appears, and Skip and Submit. The field keeps focus throughout: every press elsewhere is
 * cancelled, so a tap never takes it and a phone keeps its keyboard up between items; the field
 * is read-only, never disabled, while a mark shows.
 */
import {
  QUICK_ESTIMATES_ITEM_MS,
  type QuickEstimatesResult,
  quickEstimates,
  quickEstimatesMode,
} from '@ipp/contracts';
import { AlertCircleIcon, CheckIcon, MinusIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { fieldClass } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';
import {
  Countdown,
  LiveRegion,
  Mark,
  now,
  PlayFrame,
  ReviewSection,
  ReviewStats,
  useTicker,
} from '../shell/kit';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  CLOSE_POINTS,
  currentItem,
  DRAFT_MAX,
  formatShare,
  initRun,
  KIND_LABEL,
  lessonOf,
  markOf,
  type ReviewRow,
  RULE_LABEL,
  readingOf,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
} from './logic';

/** The keys under the field: what each appends to the draft, and what it means. */
const SUFFIX_KEYS = [
  { add: 'k', label: 'k', means: 'thousand' },
  { add: 'M', label: 'M', means: 'million' },
  { add: 'B', label: 'B', means: 'billion' },
  { add: 'e', label: 'e', means: 'times ten to the power' },
] as const;

function Play({ mode, seed, onOver }: PlayProps<QuickEstimatesResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));
  const input = useRef<HTMLInputElement>(null);

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  // The field has focus from the first frame (Start's tap is still the user's gesture), and a
  // press anywhere else is cancelled so it keeps it. Clicks still go through.
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const keep = (e: Event) => {
      if (e.target !== input.current) e.preventDefault();
    };
    document.addEventListener('pointerdown', keep);
    document.addEventListener('mousedown', keep);
    return () => {
      document.removeEventListener('pointerdown', keep);
      document.removeEventListener('mousedown', keep);
    };
  }, []);

  const q = currentItem(state);
  const asking = state.phase === 'asking';
  const total = state.deck.length;
  const last = state.phase === 'mark' ? state.entries.at(-1) : undefined;
  const mark = last ? markOf(last) : null;
  const reading = asking ? readingOf(state.draft) : null;
  const submit = () => dispatch({ type: 'submit', now: now() });
  const skip = () => dispatch({ type: 'skip', now: now() });
  const short = (q?.text.length ?? 0) <= 24;

  return (
    <PlayFrame
      title={quickEstimates.title}
      status={q ? `Item ${state.index + 1} of ${total}` : undefined}
      clock={
        state.phase === 'countdown'
          ? undefined
          : { remainingMs: state.frame * 1000, totalMs: QUICK_ESTIMATES_ITEM_MS }
      }
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-4 flex h-52 flex-col items-center justify-center text-center sm:mt-8 sm:h-60">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-full" />
        ) : (
          q && (
            <>
              <p
                className={cn(
                  'pb-3 text-xs font-medium',
                  q.rule === 'exact' ? 'text-accent-text' : 'text-fg-muted',
                )}
                data-testid="qe-tag"
                data-rule={q.rule}
              >
                {RULE_LABEL[q.rule]}
                <span aria-hidden className="px-1.5 text-fg-subtle">
                  ·
                </span>
                {KIND_LABEL[q.kind]}
              </p>
              <p
                data-testid="qe-question"
                className={cn(
                  'max-w-xl font-semibold text-balance break-words',
                  short
                    ? 'text-[2rem] leading-tight tracking-tight tabular sm:text-[3rem]'
                    : 'text-lg leading-snug sm:text-2xl',
                )}
              >
                {q.text}
              </p>
            </>
          )
        )}
      </div>

      <div className="mx-auto mt-4 w-full max-w-sm">
        <input
          ref={input}
          aria-label="Your answer"
          aria-describedby="qe-line"
          aria-invalid={state.note ? true : undefined}
          data-testid="qe-answer"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={DRAFT_MAX}
          readOnly={!asking}
          value={state.draft}
          onChange={(e) => dispatch({ type: 'edit', text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (e.shiftKey) skip();
            else submit();
          }}
          className={cn(
            fieldClass,
            'h-14 text-center text-2xl! font-medium tabular read-only:text-fg-muted sm:h-16 sm:text-3xl!',
          )}
        />
        <div className="mt-2 flex justify-center gap-2" data-testid="qe-suffixes">
          {SUFFIX_KEYS.map((k) => (
            <button
              key={k.add}
              type="button"
              disabled={!asking}
              aria-label={`Add ${k.add}: ${k.means}`}
              onClick={() => dispatch({ type: 'edit', text: state.draft + k.add })}
              className="touch-hit h-9 min-w-11 rounded-md border border-border bg-surface px-3 text-sm font-medium text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              data-testid={`qe-suffix-${k.add}`}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <div
        id="qe-line"
        className="mx-auto mt-2 flex h-10 w-full max-w-md items-center justify-center text-center text-sm"
        data-testid="qe-line"
      >
        {state.note ? (
          <span
            className="inline-flex items-center gap-1.5 font-medium text-bad-text"
            data-testid="qe-note"
          >
            <AlertCircleIcon className="size-4 shrink-0" aria-hidden />
            {state.note}
          </span>
        ) : mark ? (
          <span data-testid="qe-mark" className="min-w-0">
            <Mark outcome={mark.outcome}>{mark.text}</Mark>
          </span>
        ) : (
          reading && (
            <span className="text-fg-muted tabular" data-testid="qe-reading">
              {reading}
            </span>
          )
        )}
      </div>

      <div className="mx-auto mt-1 flex w-full max-w-sm gap-3">
        <Button
          variant="secondary"
          size="lg"
          className="touch-hit h-11 flex-1"
          disabled={!asking}
          onClick={skip}
          aria-keyshortcuts="Shift+Enter"
          data-testid="qe-skip"
        >
          Skip
          <Kbd keys="Shift+Enter" className="max-sm:hidden" aria-hidden />
        </Button>
        <Button
          variant="primary"
          size="lg"
          className="touch-hit h-11 flex-[2]"
          disabled={!asking}
          onClick={submit}
          data-testid="qe-submit"
        >
          Submit
          <Kbd
            keys="Enter"
            className="text-accent-fg/80 max-sm:hidden [&_span]:border-accent-fg/30 [&_span]:bg-transparent [&_span]:shadow-none"
            aria-hidden
          />
        </Button>
      </div>
      <p className="mx-auto mt-3 max-w-md text-center text-xs text-fg-subtle max-sm:hidden">
        3,200,000, 3.2e6, 3.2 × 10^6 and 3.2M all read the same. An estimate loses a point for every
        7% or so it is off; an exact answer scores only when exact.
      </p>
      <LiveRegion>
        {state.note
          ? state.note
          : mark
            ? `${mark.text}.`
            : q && asking
              ? `Item ${state.index + 1}, ${RULE_LABEL[q.rule].toLowerCase()}: ${q.text}`
              : state.phase === 'countdown'
                ? `Starting in ${state.frame}`
                : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

const OUTCOME_ICON = {
  close: <CheckIcon className="size-3.5 text-ok" aria-label="Close" />,
  far: <XIcon className="size-3.5 text-bad" aria-label="Far off" />,
  skipped: <MinusIcon className="size-3.5 text-fg-subtle" aria-label="Skipped" />,
  timeout: <MinusIcon className="size-3.5 text-fg-subtle" aria-label="Out of time" />,
} as const;

function Row({ r }: { r: ReviewRow }) {
  return (
    <li
      data-outcome={r.outcome}
      className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2 py-2.5 sm:grid-cols-[1rem_minmax(0,1fr)_auto]"
    >
      <span className="pt-0.5">{OUTCOME_ICON[r.outcome]}</span>
      <span className="min-w-0">
        <span className="block break-words">{r.text}</span>
        <span className="text-xs text-fg-muted">
          {RULE_LABEL[r.rule]} · {KIND_LABEL[r.kind]} · {r.seconds.toFixed(0)} s
        </span>
      </span>
      <span className="col-start-2 pt-1 text-sm tabular sm:col-start-3 sm:pt-0 sm:text-right">
        <span className="block">
          <span className="text-fg-muted">True </span>
          <span className="font-medium">{r.truth}</span>
        </span>
        <span className="block text-fg-muted">
          {r.answer === null ? (
            r.outcome === 'timeout' ? (
              'out of time'
            ) : (
              'skipped'
            )
          ) : (
            <>
              You <span className="text-fg">{r.answer}</span> ·{' '}
              <span className={cn(r.outcome === 'far' && 'text-bad-text')}>{r.off}</span>
            </>
          )}
          {' · '}
          <span className={cn('font-medium', r.points === 0 ? 'text-fg-muted' : 'text-fg')}>
            {r.points} {r.points === 1 ? 'pt' : 'pts'}
          </span>
        </span>
      </span>
      {r.shortcut && (
        <span
          className="col-start-2 pt-1 text-xs text-fg-muted sm:col-end-4"
          data-testid="qe-shortcut"
        >
          {r.shortcut}
        </span>
      )}
    </li>
  );
}

function Review({ result }: { mode: string; result: QuickEstimatesResult }) {
  const v = reviewOf(result);
  const lesson = lessonOf(result);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Points', value: `${v.score} / ${v.max}` },
            {
              label: 'Close',
              value: `${v.close} of ${v.rows.length}`,
              note: `${CLOSE_POINTS} points or more`,
              tone: 'ok',
            },
            {
              label: 'Typical estimate',
              value: v.medianOff === null ? '–' : formatShare(v.medianOff),
              note: 'off, the median',
            },
            {
              label: 'Exact items',
              value: v.exactItems === 0 ? '–' : `${v.exactRight} of ${v.exactItems}`,
              note: v.passed > 0 ? `${v.passed} passed or timed out` : 'right on the number',
              tone: v.passed > 0 ? 'bad' : undefined,
            },
          ]}
        />
      </div>
      <ReviewSection title="Each item">
        <p className="pb-1 text-xs text-fg-muted">
          The true value, your answer, how far off and the points, with the quick way under each.
        </p>
        <ol className="divide-y divide-border" data-testid="qe-rows">
          {v.rows.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's items never reorder
            <Row key={i} r={r} />
          ))}
        </ol>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="qe-lesson">
          {lesson.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {v.byKind.length > 1 && (
            <ul className="grid gap-x-6 pt-1 text-xs tabular sm:grid-cols-2" data-testid="qe-kinds">
              {v.byKind.map((k) => (
                <li key={k.kind} className="flex justify-between gap-3 py-0.5">
                  <span>{KIND_LABEL[k.kind]}</span>
                  <span>
                    {k.points} of {k.items * 10} points · {(k.seconds / k.items).toFixed(0)} s each
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<QuickEstimatesResult>({
  spec: quickEstimates,
  Play,
  Review,
  keyboard: () => 'decimal',
  summarize(result) {
    const v = reviewOf(result);
    if (v.answered === 0) return `${v.rows.length} items, none answered`;
    const typical =
      v.medianOff === null ? '' : ` · typical estimate ${formatShare(v.medianOff)} off`;
    return `${v.close} of ${v.rows.length} close${typical}`;
  },
  rules: (mode) => [
    `${quickEstimatesMode(mode).items} items, a minute each: products, roots, powers, growth, series and rates from stated figures to estimate, and counts and shortcut products to work out exactly. No calculator.`,
    'Type one number and press Enter; Shift+Enter skips. 3,200,000, 3.2e6, 3.2 × 10^6 and 3.2M all read the same, and the line under the field shows what it read.',
    'An estimate scores 10, less a point for every 7% or so it is off either way: 10% high scores 9, 25% high 7, half or double 0.',
    'An item marked Exact answer scores 10 when exact and 5 when off by one, else nothing.',
  ],
});
