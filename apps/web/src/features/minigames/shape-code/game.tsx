'use client';
import {
  SHAPE_CODE_CHAINED_PAIRS,
  SHAPE_CODE_CLOCK_MS,
  SHAPE_CODE_COUNT,
  SHAPE_CODE_OPTIONS,
  type ShapeCodeResult,
  shapeCode,
} from '@ipp/contracts';
import { ArrowRightIcon, CheckIcon, MinusIcon, XIcon } from 'lucide-react';
import { Fragment, useCallback, useReducer, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';
import {
  ChoiceButton,
  Countdown,
  FoldList,
  LiveRegion,
  Mark,
  now,
  PlayFrame,
  ReviewSection,
  ReviewStats,
  useGameKeys,
  useReportOver,
  useTicker,
} from '../shell/kit';
import { PracticeFrame, type PracticeProps } from '../shell/practice';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  asMode,
  deckOf,
  describeRow,
  type ItemReview,
  initRun,
  type NearMiss,
  type Question,
  type RunState,
  readOff,
  resultOf,
  reviewItem,
  routeOf,
  runningScore,
  runReducer,
  stepsOf,
  summarize,
} from './logic';
import { ShapeRow } from './shapes';

const MISS_LABEL: Record<NearMiss, string> = {
  inverse: 'the code read backwards',
  swap: 'one swap away',
  order: 'right with the codes reversed',
  other: 'another code',
};

function CodeChip({
  code,
  hidden,
  small,
  testId,
}: {
  code: string | null;
  hidden?: boolean;
  small?: boolean;
  testId?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-md font-mono font-semibold tracking-wider tabular',
        small ? 'h-8 min-w-16 px-2 text-base' : 'h-10 min-w-18 px-2.5 text-lg sm:h-11 sm:text-xl',
        code === null
          ? 'border-2 border-dashed border-accent/70 bg-accent-soft/30 text-accent-text'
          : hidden
            ? 'border border-accent/60 bg-accent-soft/40 text-fg'
            : 'border border-border bg-surface-2 text-fg',
      )}
      data-testid={testId}
    >
      {code ?? '?'}
    </span>
  );
}

const Arrow = () => <ArrowRightIcon className="size-4 shrink-0 text-fg-subtle" aria-hidden />;

function Stage({ q }: { q: Question }) {
  const spoken = q.codes
    .map((c, i) => (i === q.hidden ? 'hidden' : [...c].join(' ')))
    .join(', then ');
  return (
    <div className="grid h-full grid-cols-[2.5rem_auto] content-center items-center justify-center gap-x-3 gap-y-3 sm:grid-cols-[3rem_auto] sm:gap-y-4">
      <span className="text-sm text-fg-muted">In</span>
      <ShapeRow row={q.input} numbered label="In" testId="sc-input" />
      <span className="text-sm text-fg-muted">{q.codes.length === 1 ? 'Code' : 'Codes'}</span>
      <p className="flex min-h-10 items-center gap-1.5 sm:min-h-11 sm:gap-2" data-testid="sc-codes">
        <span className="sr-only">Codes: {spoken}</span>
        <span aria-hidden className="contents">
          {q.codes.map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: an item's codes never reorder
            <Fragment key={i}>
              {i > 0 && <Arrow />}
              <CodeChip
                code={i === q.hidden ? null : c}
                testId={i === q.hidden ? 'sc-hidden' : 'sc-code'}
              />
            </Fragment>
          ))}
        </span>
      </p>
      <span className="text-sm text-fg-muted">Out</span>
      <ShapeRow row={q.output} numbered label="Out" testId="sc-output" />
    </div>
  );
}

/** Without a question the buttons stand empty: no answer shows before the clock starts. */
function Options({
  q,
  picked,
  onPick,
}: {
  q: Question | null;
  /** Once answered, in practice: null for a skip. */
  picked?: number | null;
  onPick: (option: number) => void;
}) {
  const answered = picked !== undefined;
  return (
    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" data-testid="sc-options">
      {Array.from({ length: SHAPE_CODE_OPTIONS }, (_, k) => {
        const o = q?.options[k];
        return (
          <ChoiceButton
            // biome-ignore lint/suspicious/noArrayIndexKey: the candidates of an item never reorder
            key={k}
            keys={String(k + 1)}
            disabled={!q || answered}
            tone={
              answered && k === q?.answer ? 'right' : answered && k === picked ? 'wrong' : undefined
            }
            className="h-14 font-mono text-xl tracking-wider sm:h-16 sm:text-2xl"
            aria-label={`Candidate ${k + 1}${o ? `: ${[...o].join(' ')}` : ''}`}
            data-testid={`sc-option-${k}`}
            onClick={() => onPick(k)}
          >
            {o}
          </ChoiceButton>
        );
      })}
    </div>
  );
}

const promptOf = (q: Question) =>
  q.codes.length === 1 ? 'Which code turns the row in into the row out?' : 'Which code is hidden?';

const spokenOf = (q: Question) => `In: ${describeRow(q.input)}. Out: ${describeRow(q.output)}.`;

function LastMark({ state }: { state: RunState }) {
  const last = state.last;
  const q = last ? state.deck[last.index] : null;
  if (!last || !q) return null;
  const code = q.codes[q.hidden];
  if (last.mark === 'right') return <Mark outcome="right">Right: {code}</Mark>;
  return (
    <Mark outcome={last.mark === 'wrong' ? 'wrong' : 'skipped'}>
      {last.mark === 'wrong' ? 'Wrong' : 'Skipped'}: it was {code}
    </Mark>
  );
}

function Play({ mode, seed, onOver }: PlayProps<ShapeCodeResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  useReportOver(state, resultOf, onOver);

  useGameKeys((key) => {
    if (state.phase !== 'test') return false;
    if (/^[1-4]$/.test(key)) dispatch({ type: 'pick', option: Number(key) - 1, now: now() });
    else if (key === 's' || key === 'S') dispatch({ type: 'skip', now: now() });
    else return false;
    return true;
  });

  const count = state.deck.length;
  const testing = state.phase === 'test';
  const q = state.deck[Math.min(state.index, count - 1)] as Question;
  return (
    <PlayFrame
      title={shapeCode.title}
      clock={{ remainingMs: state.secondsLeft * 1000, totalMs: SHAPE_CODE_CLOCK_MS[state.mode] }}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Item ${Math.min(state.index + 1, count)} of ${count}${
              q.codes.length > 1 ? ` · ${q.codes.length} codes` : ''
            }`
      }
      score={runningScore(state)}
      onStop={() => dispatch({ type: 'stop', now: now() })}
    >
      <div className="mt-4 h-[15.5rem] sm:mt-8 sm:h-[18rem]" data-testid="sc-stage">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-full" />
        ) : (
          <Stage q={q} />
        )}
      </div>
      <div className={cn('mt-3', !testing && 'pointer-events-none opacity-60')}>
        <p className="text-center text-xs text-fg-muted">{promptOf(q)}</p>
        <Options
          q={testing ? q : null}
          onPick={(option) => dispatch({ type: 'pick', option, now: now() })}
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="flex items-center gap-3 text-xs text-fg-muted max-sm:hidden">
            <span className="inline-flex items-center gap-1">
              <Kbd keys="1" />–<Kbd keys="4" /> pick
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd keys="S" /> skip
            </span>
          </p>
          <Button
            variant="ghost"
            className="ml-auto h-11"
            disabled={!testing}
            onClick={() => dispatch({ type: 'skip', now: now() })}
            data-testid="sc-skip"
          >
            Skip
          </Button>
        </div>
      </div>
      <div className="mt-2 flex h-6 justify-center" data-testid="sc-last">
        <LastMark state={state} />
      </div>
      <LiveRegion>
        {testing
          ? `Item ${state.index + 1}. ${spokenOf(q)}${
              state.last
                ? ` Last answer ${state.last.mark === 'blank' ? 'skipped' : state.last.mark}.`
                : ''
            }`
          : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Worked({ it, left }: { it: ItemReview; left: boolean }) {
  const steps = stepsOf(it);
  const hidden = steps[it.hidden];
  const route = routeOf(it);
  const pick = it.given === null ? null : it.options[it.given];
  return (
    <li className="flex gap-3 py-3 first:pt-0" data-testid="sc-missed-item">
      {it.mark === 'right' ? (
        <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-ok" aria-label="Right" />
      ) : it.mark === 'wrong' ? (
        <XIcon className="mt-0.5 size-3.5 shrink-0 text-bad" aria-label="Wrong" />
      ) : (
        <MinusIcon className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" aria-label="Skipped" />
      )}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-xs text-fg-muted tabular">{it.index + 1}.</span>
          <span>
            The code was{' '}
            <span className="font-mono font-semibold text-ok-text" data-testid="sc-missed-code">
              {it.code}
            </span>
          </span>
          {it.mark === 'right' ? null : pick ? (
            <span className="text-fg-muted">
              · you picked <span className="font-mono text-bad-text">{pick}</span>
              {it.miss && it.miss !== 'other' ? `, ${MISS_LABEL[it.miss]}` : ''}
            </span>
          ) : (
            <span className="text-fg-muted">
              · {left ? 'left when the clock ran out' : 'skipped'}
            </span>
          )}
        </p>
        <div className="mt-2 grid grid-cols-[4.5rem_auto] items-center justify-start gap-x-3 gap-y-2">
          <span className="text-xs text-fg-muted">In</span>
          <ShapeRow row={it.input} size="sm" label="In" />
          {steps.map((s, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: an item's steps never reorder
            <Fragment key={i}>
              <span className="flex flex-col items-start gap-0.5">
                <CodeChip code={s.code} hidden={s.hidden && steps.length > 1} small />
                {steps.length > 1 && (s.hidden || i === steps.length - 1) && (
                  <span className="text-2xs">
                    {s.hidden && <span className="text-accent-text">hidden</span>}
                    {s.hidden && i === steps.length - 1 && ' · '}
                    {i === steps.length - 1 && <span className="text-fg-muted">out</span>}
                  </span>
                )}
              </span>
              <ShapeRow
                row={s.after}
                size="sm"
                under={[...s.code]}
                highlight={s.hidden}
                label={i === steps.length - 1 ? 'Out' : `After code ${i + 1}`}
              />
            </Fragment>
          ))}
        </div>
        <p className="mt-2 text-xs text-fg-muted">
          {route
            ? `${route} The digits under the row after it are the code.`
            : hidden && `Read off: ${readOff(hidden)}`}
        </p>
      </div>
    </li>
  );
}

function Practice({ mode, seed, onStart, onLeave }: PracticeProps) {
  const [deck] = useState(() => deckOf(mode, seed));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const q = deck[index] as Question;
  const pick = (option: number | null) => {
    if (picked === undefined) setPicked(option);
  };
  useGameKeys((key) => {
    if (/^[1-4]$/.test(key)) pick(Number(key) - 1);
    else if (key === 's' || key === 'S') pick(null);
    else return false;
    return true;
  });
  const it = picked === undefined ? null : reviewItem(q, picked, index);
  return (
    <PracticeFrame
      title={shapeCode.title}
      index={index}
      spoken={spokenOf(q)}
      mark={
        it && {
          outcome: it.mark === 'blank' ? 'skipped' : it.mark,
          text: `${it.mark === 'right' ? 'Right' : it.mark === 'wrong' ? 'Wrong' : 'Skipped'}: the code is ${it.code}`,
          why: (
            <ul>
              <Worked it={it} left={false} />
            </ul>
          ),
        }
      }
      onNext={() => {
        setIndex(index + 1);
        setPicked(undefined);
      }}
      onStart={onStart}
      onLeave={onLeave}
    >
      <div className="mt-4 h-[15.5rem] sm:mt-8 sm:h-[18rem]" data-testid="sc-stage">
        <Stage q={q} />
      </div>
      <p className="mt-3 text-center text-xs text-fg-muted">{promptOf(q)}</p>
      <Options q={q} picked={picked} onPick={pick} />
      {picked === undefined && (
        <Button variant="ghost" className="mt-3 ml-auto flex h-11" onClick={() => pick(null)}>
          Skip
        </Button>
      )}
    </PracticeFrame>
  );
}

function Review({ mode, result }: { mode: string; result: ShapeCodeResult }) {
  const m = asMode(mode);
  const s = summarize(result, m);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Right', value: s.right, note: '+1 each', tone: 'ok' },
            { label: 'Wrong', value: s.wrong, note: '−1 each', tone: 'bad' },
            { label: 'Skipped or left', value: s.blank, note: `of ${SHAPE_CODE_COUNT[m]}` },
            {
              label: 'Per item',
              value: s.secondsEach === null ? '–' : `${s.secondsEach.toFixed(1)} s`,
              note: 'answered, on average',
            },
          ]}
        />
      </div>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="sc-advice">
          {s.advice.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      </ReviewSection>
      {s.byPlace.length > 0 && (
        <ReviewSection title="By where the code was hidden">
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-3" data-testid="sc-by-place">
            {s.byPlace.map((p) => (
              <li key={p.label} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{p.label}</span>
                <span className="text-fg-muted tabular">
                  {p.right} of {p.total}
                </span>
              </li>
            ))}
          </ul>
        </ReviewSection>
      )}
      <ReviewSection
        title={s.missed.length ? 'Missed and skipped, worked through' : 'Every item right'}
      >
        {s.missed.length === 0 ? (
          <p className="text-fg-muted">No item missed or skipped.</p>
        ) : (
          <>
            <p className="mb-3 text-xs text-fg-muted">
              The digits under a row say where each shape was in the row above: they are the code
              applied there.
            </p>
            <FoldList items={s.missed} className="divide-y divide-border" testId="sc-missed">
              {(it) => (
                <Worked
                  key={it.index}
                  it={it}
                  left={result.ended === 'time' && it.index === result.items.length - 1}
                />
              )}
            </FoldList>
          </>
        )}
      </ReviewSection>
    </>
  );
}

const rulesOf = (mode: string): string[] => {
  const m = asMode(mode);
  const how =
    'A code is four digits that reorder a row of four shapes. Each digit says where the shape in its place comes from: 3142 puts the third shape first, then the first, the fourth and the second.';
  const marks =
    'A right pick scores 1, a wrong one costs 1, a skip scores 0. Pick with a tap or keys 1 to 4; S skips.';
  return m === 'chained'
    ? [
        how,
        `Two codes are applied in turn (three from item ${SHAPE_CODE_CHAINED_PAIRS + 1}), one of them hidden. From the row in, the codes shown and the row out, pick the hidden code from four.`,
        `${SHAPE_CODE_COUNT.chained} items, one after another, in ${SHAPE_CODE_CLOCK_MS.chained / 60_000} minutes. ${marks}`,
      ]
    : [
        how,
        'You see the row in and the row out: pick the code that turns one into the other from four.',
        `${SHAPE_CODE_COUNT.single} items, one after another, in ${SHAPE_CODE_CLOCK_MS.single / 60_000} minutes. ${marks}`,
      ];
};

export default defineMinigameModule<ShapeCodeResult>({
  spec: shapeCode,
  Play,
  Review,
  Practice,
  summarize(result, mode) {
    const s = summarize(result, mode);
    return `${s.right} right, ${s.wrong} wrong, ${s.blank} skipped or left`;
  },
  rules: rulesOf,
});
