'use client';
/**
 * Interval estimation: the play screen and the review. One stage of fixed height holds the
 * question (a line of text, or the dots to count), then the two fields, the line where a note or
 * the last mark appears, and Skip and Submit. Every press outside the fields is cancelled, so a
 * tap on a button never takes focus from them and a phone keeps its keyboard up between
 * questions; the fields are read-only, never disabled, while a mark shows.
 */
import {
  INTERVALS_QUESTION_MS,
  INTERVALS_QUESTIONS,
  INTERVALS_TIERS,
  type IntervalsResult,
  intervals,
} from '@ipp/contracts';
import { AlertCircleIcon, CheckIcon, MinusIcon, XIcon } from 'lucide-react';
import type * as React from 'react';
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
  type BoundField,
  currentQuestion,
  FIELD_MAX,
  formatPercent,
  type IntervalsQuestion,
  initRun,
  KIND_LABEL,
  lessonOf,
  markOf,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
} from './logic';
import { DOT_RADIUS, DOTS_HEIGHT, DOTS_WIDTH } from './questions';

/** Points by width, in the words of the rules and the review. */
const TIER_WORDS = INTERVALS_TIERS.map(([max, points]) => ({
  width: Number.isFinite(max) ? `up to ${formatPercent(max)}` : 'wider',
  points,
}));

function Dots({ q }: { q: IntervalsQuestion }) {
  return (
    <svg
      viewBox={`0 0 ${DOTS_WIDTH} ${DOTS_HEIGHT}`}
      className="mt-2 h-48 max-w-full rounded-md border border-border bg-surface-2 sm:h-56"
      role="img"
      aria-label="A field of dots"
      data-testid="iv-dots"
    >
      {q.dots?.map((d, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a question's dots never reorder
        <circle key={i} cx={d.x} cy={d.y} r={DOT_RADIUS} className="fill-fg" />
      ))}
    </svg>
  );
}

function Question({ q }: { q: IntervalsQuestion }) {
  if (q.kind === 'dots')
    return (
      <>
        <p className="text-base font-medium" data-testid="iv-question">
          {q.text}
        </p>
        <Dots q={q} />
      </>
    );
  const short = q.text.length <= 24;
  return (
    <p
      data-testid="iv-question"
      className={cn(
        'max-w-xl font-semibold text-balance break-words',
        short
          ? 'text-[2rem] leading-tight tracking-tight tabular sm:text-[3rem]'
          : 'text-lg leading-snug sm:text-2xl',
      )}
    >
      {q.text}
    </p>
  );
}

function BoundInput({
  field,
  label,
  value,
  percent,
  readOnly,
  inputRef,
  onEdit,
  onEnter,
}: {
  field: BoundField;
  label: string;
  value: string;
  percent: boolean;
  readOnly: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onEdit: (text: string) => void;
  onEnter: (shift: boolean) => void;
}) {
  return (
    <label className="min-w-0 flex-1">
      <span className="block pb-1 text-xs font-medium text-fg-muted">{label}</span>
      <span className="relative block">
        <input
          ref={inputRef}
          data-testid={`iv-${field}`}
          inputMode="decimal"
          enterKeyHint={field === 'lo' ? 'next' : 'done'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={FIELD_MAX}
          readOnly={readOnly}
          aria-describedby="iv-note"
          value={value}
          onChange={(e) => onEdit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            onEnter(e.shiftKey);
          }}
          className={cn(
            fieldClass,
            'h-14 text-center text-2xl! font-medium tabular read-only:text-fg-muted sm:h-16 sm:text-3xl!',
            percent && 'pr-8 pl-8',
          )}
        />
        {percent && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xl text-fg-subtle"
          >
            %
          </span>
        )}
      </span>
    </label>
  );
}

function Play({ mode, seed, onOver }: PlayProps<IntervalsResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));
  const lo = useRef<HTMLInputElement>(null);
  const hi = useRef<HTMLInputElement>(null);

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  // Low takes focus before paint whenever a question appears; focus never leaves the fields
  // between questions (they are read-only during a mark, never disabled).
  const asking = state.phase === 'asking';
  const askingIndex = asking ? state.index : -1;
  useLayoutEffect(() => {
    if (askingIndex >= 0) lo.current?.focus({ preventScroll: true });
  }, [askingIndex]);

  const keepFocus = (e: React.PointerEvent | React.MouseEvent) => {
    if (e.target !== lo.current && e.target !== hi.current) e.preventDefault();
  };

  const q = currentQuestion(state);
  const last = state.phase === 'mark' ? state.entries.at(-1) : undefined;
  const mark = last ? markOf(last) : null;
  const percent = q?.unit === 'percent';
  const submit = () => dispatch({ type: 'submit', now: now() });
  const skip = () => dispatch({ type: 'skip', now: now() });

  return (
    <PlayFrame
      title={intervals.title}
      status={q ? `Question ${state.index + 1} of ${INTERVALS_QUESTIONS}` : undefined}
      clock={
        state.phase === 'countdown'
          ? undefined
          : {
              remainingMs: state.frame * 1000,
              totalMs: INTERVALS_QUESTION_MS,
            }
      }
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: not an action, it only keeps focus in the fields */}
      <div onPointerDown={keepFocus} onMouseDown={keepFocus}>
        <div className="mt-4 flex h-64 flex-col items-center justify-center text-center sm:mt-8 sm:h-72">
          {state.phase === 'countdown' ? (
            <Countdown digit={state.frame} className="h-full" />
          ) : (
            q && (
              <>
                <p className="pb-2 text-xs font-medium text-fg-muted" data-testid="iv-kind">
                  {KIND_LABEL[q.kind]}
                  {q.unit === 'percent' && ', in percent'}
                </p>
                <Question q={q} />
              </>
            )
          )}
        </div>

        <div className="mx-auto mt-4 flex w-full max-w-md items-end gap-3">
          <BoundInput
            field="lo"
            label="Low"
            value={state.lo}
            percent={percent}
            readOnly={!asking}
            inputRef={lo}
            onEdit={(text) => dispatch({ type: 'edit', field: 'lo', text })}
            onEnter={(shift) => (shift ? skip() : hi.current?.focus({ preventScroll: true }))}
          />
          <span aria-hidden className="pb-4 text-xl text-fg-subtle sm:pb-5">
            –
          </span>
          <BoundInput
            field="hi"
            label="High"
            value={state.hi}
            percent={percent}
            readOnly={!asking}
            inputRef={hi}
            onEdit={(text) => dispatch({ type: 'edit', field: 'hi', text })}
            onEnter={(shift) => (shift ? skip() : submit())}
          />
        </div>

        <div
          id="iv-note"
          className="mx-auto mt-2 flex h-10 w-full max-w-md items-center justify-center text-center text-sm"
          data-testid="iv-line"
        >
          {state.note ? (
            <span
              className="inline-flex items-center gap-1.5 font-medium text-bad-text"
              data-testid="iv-note"
            >
              <AlertCircleIcon className="size-4 shrink-0" aria-hidden />
              {state.note}
            </span>
          ) : (
            mark && (
              <span data-testid="iv-mark" className="min-w-0">
                <Mark outcome={mark.outcome}>{mark.text}</Mark>
              </span>
            )
          )}
        </div>

        <div className="mx-auto mt-2 flex w-full max-w-md gap-3">
          <Button
            variant="secondary"
            size="lg"
            className="touch-hit h-11 flex-1"
            disabled={!asking}
            onClick={skip}
            aria-keyshortcuts="Shift+Enter"
            data-testid="iv-skip"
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
            data-testid="iv-submit"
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
          Tab or Enter moves from Low to High. Points for a hit by width as a share of the truth:{' '}
          <span className="tabular">≤10% 10 · ≤25% 8 · ≤50% 6 · ≤100% 4 · ≤200% 2 · wider 1</span>
        </p>
      </div>
      <LiveRegion>
        {state.note
          ? state.note
          : mark
            ? `${mark.text}.`
            : q && asking
              ? `Question ${state.index + 1}: ${q.text}`
              : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function PointsTable() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-fg-muted tabular" data-testid="iv-tiers">
      {TIER_WORDS.map((t) => (
        <li key={t.width}>
          {t.width} <span className="font-medium text-fg">{t.points}</span>
        </li>
      ))}
      <li>
        a miss <span className="font-medium text-fg">0</span>
      </li>
    </ul>
  );
}

const OUTCOME_ICON = {
  hit: <CheckIcon className="size-3.5 text-ok" aria-label="Inside" />,
  miss: <XIcon className="size-3.5 text-bad" aria-label="Outside" />,
  skipped: <MinusIcon className="size-3.5 text-fg-subtle" aria-label="Skipped" />,
  timeout: <MinusIcon className="size-3.5 text-fg-subtle" aria-label="Out of time" />,
} as const;

function Review({ result }: { mode: string; result: IntervalsResult }) {
  const v = reviewOf(result);
  const lesson = lessonOf(result);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Points', value: `${v.score} / ${v.max}` },
            {
              label: 'Held the truth',
              value: `${v.hits} of ${v.answered}`,
              note: v.hitRate === null ? 'no intervals' : formatPercent(v.hitRate),
              tone: 'ok',
            },
            {
              label: 'Median width',
              value: v.medianWidth === null ? '–' : formatPercent(v.medianWidth),
              note: 'of the true value',
            },
            { label: 'Skipped or timed out', value: v.passed, tone: v.passed ? 'bad' : undefined },
          ]}
        />
      </div>
      <ReviewSection title="Each question">
        <p className="pb-1 text-xs text-fg-muted">
          True value · your interval · points. Misses are marked with a cross.
        </p>
        <ol className="divide-y divide-border" data-testid="iv-rows">
          {v.rows.map((r, i) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's questions never reorder
              key={i}
              data-outcome={r.outcome}
              className="grid grid-cols-[1rem_1fr] gap-x-2 py-2 sm:grid-cols-[1rem_1fr_auto]"
            >
              <span className="pt-0.5">{OUTCOME_ICON[r.outcome]}</span>
              <span className="min-w-0">
                <span className="block break-words">{r.text}</span>
                <span className="text-xs text-fg-muted">{KIND_LABEL[r.kind]}</span>
              </span>
              <span className="col-start-2 text-sm tabular sm:col-start-3 sm:text-right">
                <span className="font-medium">{r.truth}</span>
                <span className="text-fg-muted">
                  {' · '}
                  {r.interval === null ? (
                    r.outcome === 'timeout' ? (
                      'out of time'
                    ) : (
                      'skipped'
                    )
                  ) : (
                    <span className={cn(r.outcome === 'miss' && 'text-bad-text')}>
                      {r.outcome === 'miss' && <span className="sr-only">Missed: </span>}
                      {r.interval}
                    </span>
                  )}
                  {' · '}
                </span>
                <span className={cn('font-medium', r.points === 0 && 'text-fg-muted')}>
                  {r.points} {r.points === 1 ? 'pt' : 'pts'}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-3 border-t border-border pt-3">
          <p className="pb-1 text-xs text-fg-muted">
            Points for an interval that holds the truth, by its width as a share of the true value
          </p>
          <PointsTable />
        </div>
      </ReviewSection>
      <ReviewSection title="Calibration">
        <div className="space-y-2 text-fg-muted" data-testid="iv-lesson">
          {lesson.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {v.byKind.some((k) => k.answered > 0) && (
            <p className="tabular" data-testid="iv-by-kind">
              Held the truth by kind:{' '}
              {v.byKind
                .filter((k) => k.answered > 0)
                .map((k) => `${KIND_LABEL[k.kind]} ${k.hits} of ${k.answered}`)
                .join(' · ')}
            </p>
          )}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<IntervalsResult>({
  spec: intervals,
  Play,
  Review,
  keyboard: () => 'decimal',
  summarize(result) {
    const v = reviewOf(result);
    if (v.answered === 0) return `${v.rows.length} questions, no intervals given`;
    return `${v.hits} of ${v.answered} intervals held the truth · median width ${formatPercent(v.medianWidth ?? 0)}`;
  },
  rules: (mode) => [
    mode === 'probability'
      ? 'Fifteen questions, 45 seconds each: chances and expected values on dice, coins and cards.'
      : 'Fifteen questions, 45 seconds each: chances, expected values, awkward arithmetic and dots to count.',
    'Give a low and a high bound. An interval that holds the true value scores, the tighter the more; one that misses scores 0, as do Skip and running out of time.',
    `Points by width as a share of the true value: ${TIER_WORDS.map((t) => `${t.width} ${t.points}`).join(', ')}.`,
    'Type plain numbers; a percentage as a number (37.5 for 37.5%). Enter moves from Low to High, then submits.',
  ],
});
