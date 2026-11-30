'use client';
/**
 * Missing shape: the play screen and the review. The board is a square of fixed size (the
 * countdown takes its place first), the shapes to pick from sit in one row under it, and the mark
 * of the last answer has a reserved line beside Skip, so nothing moves from one grid to the next.
 * After an answer the marked cell shows the right shape for a moment before the next grid.
 */
import { type MissingShapeResult, missingShape } from '@ipp/contracts';
import { useCallback, useEffect, useReducer, useRef } from 'react';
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
import { Board, type CellKind, MissingShapeGlyph } from './board';
import {
  CLOCK_STEP_MS,
  cellName,
  clockOf,
  type Explanation,
  type ItemReview,
  initRun,
  lastMark,
  MISSING_SHAPE_NAMES,
  type RunState,
  remainingMs,
  resultOf,
  reviewRun,
  runReducer,
  scoreOf,
  seconds,
  shapeName,
  sideOf,
} from './logic';

const LEVEL_LABEL = ['Direct', 'One cell first', 'Two cells first'] as const;

/** The board while playing: the givens, and the marked cell (answered, in the pause). */
function playCells(s: RunState): CellKind[] {
  const g = s.grid;
  if (!g) return [];
  const last = s.phase === 'gap' ? lastMark(s) : null;
  return g.cells.map((v, i): CellKind => {
    if (i === g.target)
      return last
        ? { kind: 'answer', shape: last.answer, tone: last.mark === 'right' ? 'right' : 'wrong' }
        : { kind: 'mark' };
    return v >= 0 ? { kind: 'given', shape: v } : { kind: 'empty' };
  });
}

function LastMark({ s }: { s: RunState }) {
  const last = lastMark(s);
  if (!last) return null;
  const it = `it was the ${shapeName(last.answer).toLowerCase()}`;
  if (last.mark === 'right') return <Mark outcome="right">Right</Mark>;
  if (last.mark === 'skipped') return <Mark outcome="skipped">Skipped: {it}</Mark>;
  return <Mark outcome="wrong">Wrong: {it}</Mark>;
}

function Play({ mode, seed, onOver }: PlayProps<MissingShapeResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(
    useCallback((t: number) => dispatch({ type: 'tick', now: t }), []),
    CLOCK_STEP_MS / 2,
  );

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const n = state.side;
  useGameKeys((key) => {
    if (key === 's' || key === 'S') dispatch({ type: 'skip', now: now() });
    else if (/^[1-9]$/.test(key) && Number(key) <= n)
      dispatch({ type: 'pick', shape: Number(key) - 1, now: now() });
    else return false;
    return true;
  });

  const answering = state.phase === 'item';
  const gap = state.phase === 'gap';
  const last = gap ? lastMark(state) : null;
  const picked = gap ? state.items.at(-1)?.given : undefined;

  return (
    <PlayFrame
      title={missingShape.title}
      status={state.phase === 'countdown' ? undefined : `Grid ${state.index + 1}`}
      clock={{ remainingMs: remainingMs(state), totalMs: state.clockMs }}
      score={scoreOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mx-auto mt-4 w-full max-w-[22rem] sm:mt-8">
        <p className="h-6 text-center text-sm text-fg-muted" data-testid="ms-prompt">
          {state.phase === 'countdown' ? '' : 'Which shape goes in the marked cell?'}
        </p>
        <div
          className="mt-1 aspect-square w-full"
          data-testid="ms-stage"
          data-givens={state.grid?.givens}
          data-target={state.grid?.target}
        >
          {state.phase === 'countdown' || !state.grid ? (
            <Countdown digit={state.frame} className="h-full" />
          ) : (
            <Board side={n} cells={playCells(state)} className="h-full w-full" testId="ms-board" />
          )}
        </div>
        <div
          className="mt-4 grid gap-1.5 sm:gap-2"
          style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
          data-testid="ms-choices"
        >
          {MISSING_SHAPE_NAMES.slice(0, n).map((name, v) => (
            <ChoiceButton
              key={name}
              keys={String(v + 1)}
              aria-label={name}
              disabled={!answering}
              tone={
                last && v === last.answer
                  ? 'right'
                  : last && v === picked && last.mark === 'wrong'
                    ? 'wrong'
                    : undefined
              }
              className="min-h-16 flex-col gap-1 px-1 py-2 text-2xs sm:min-h-20 sm:pt-6 sm:text-xs"
              data-testid={`ms-choice-${v}`}
              onClick={() => dispatch({ type: 'pick', shape: v, now: now() })}
            >
              <MissingShapeGlyph shape={v} className="size-7 sm:size-8" />
              <span className="max-w-full truncate">{name}</span>
            </ChoiceButton>
          ))}
        </div>
        <div className="mt-3 flex h-12 items-center gap-3">
          <div className="min-w-0 flex-1" data-testid="ms-mark">
            {state.items.length > 0 && <LastMark s={state} />}
          </div>
          <ChoiceButton
            keys="S"
            className="min-h-11 shrink-0 pr-9 text-sm max-sm:pr-3"
            disabled={!answering}
            onClick={() => dispatch({ type: 'skip', now: now() })}
            data-testid="ms-skip"
          >
            Skip
          </ChoiceButton>
        </div>
        <p className="mt-1 text-center text-xs text-fg-subtle max-sm:hidden">
          Keys 1 to {n} pick a shape, S skips
        </p>
      </div>
      <LiveRegion>
        {answering && state.grid
          ? `Grid ${state.index + 1}: the marked cell is ${cellName(state.grid.target, n)}.`
          : last
            ? last.mark === 'right'
              ? 'Right.'
              : `${last.mark === 'wrong' ? 'Wrong' : 'Skipped'}: it was the ${shapeName(last.answer).toLowerCase()}.`
            : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

/** "the circle, the square and the star". */
function shapeList(shapes: readonly number[]): string {
  const words = shapes.map((v) => `the ${shapeName(v).toLowerCase()}`);
  return words.length <= 1
    ? (words[0] ?? 'nothing')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** The review's board of a grid: the answer in place, the steps dashed, idle givens faint. */
function reviewCells(r: ItemReview): CellKind[] {
  const e = r.explanation;
  const used = new Set<number>();
  const stepOf = new Map<number, number>();
  if (e) {
    for (const step of [e.target, ...e.steps]) for (const o of step.ruledOut) used.add(o.by);
    for (const [k, s] of e.steps.entries()) stepOf.set(s.cell, k + 1);
  }
  return r.cells.map((v, i): CellKind => {
    if (i === r.item.cell) return { kind: 'answer', shape: r.answer, tone: 'right' };
    const step = stepOf.get(i);
    if (step !== undefined && e)
      return { kind: 'step', shape: e.steps[step - 1]?.value ?? 0, step };
    if (v >= 0) return { kind: 'given', shape: v, faint: !used.has(i) };
    return { kind: 'empty' };
  });
}

function Deduction({ e, side }: { e: Explanation; side: number }) {
  const givenOut = e.target.ruledOut.filter((o) => o.given).map((o) => o.shape);
  const stepOut = e.target.ruledOut.filter((o) => !o.given).map((o) => o.shape);
  const stepNumber = new Map(e.steps.map((s, k) => [s.cell, k + 1]));
  return (
    <ol className="mt-1.5 space-y-1 text-fg-muted" data-testid="ms-deduction">
      <li>
        Its row and column hold {shapeList(givenOut)}
        {stepOut.length > 0 ? `, which leaves ${stepOut.length + 1} shapes open.` : '.'}
      </li>
      {e.steps.map((s, k) => {
        const given = s.ruledOut.filter((o) => o.given).map((o) => o.shape);
        const found = s.ruledOut.filter((o) => !o.given);
        return (
          <li key={s.cell}>
            <span className="font-medium text-fg">{k + 1}.</span>{' '}
            {cellName(s.cell, side).replace(/^r/, 'R')} must be the{' '}
            {shapeName(s.value).toLowerCase()}: its row and column hold {shapeList(given)}
            {found.length > 0 &&
              `, and ${shapeList(found.map((o) => o.shape))} found at step ${found
                .map((o) => stepNumber.get(o.by))
                .join(' and ')}`}
            .
          </li>
        );
      })}
      <li className="text-fg">
        {stepOut.length > 0
          ? `That rules out ${shapeList(stepOut)} in the marked cell too, leaving the ${shapeName(e.answer).toLowerCase()}.`
          : `That leaves only the ${shapeName(e.answer).toLowerCase()}.`}
      </li>
    </ol>
  );
}

/** Missed grids the review draws; the rest are counted. */
const MISSED_SHOWN = 12;

function Review({ mode, result }: { mode: string; result: MissingShapeResult }) {
  const s = reviewRun(result, mode);
  const side = sideOf(mode);
  const missed = s.missed.slice(0, MISSED_SHOWN);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Right', value: s.right, tone: 'ok' },
            { label: 'Wrong', value: s.wrong, tone: 'bad', note: 'a point each' },
            { label: 'Skipped', value: s.skipped, note: 'cost nothing' },
            { label: 'Mean time', value: seconds(s.meanMs), note: 'of your answers' },
          ]}
        />
      </div>
      <ReviewSection title="By difficulty">
        <dl className="grid grid-cols-3 gap-4 tabular" data-testid="ms-levels">
          {s.byLevel.map((l) => (
            <div key={l.level} className="min-w-0">
              <dt className="text-xs text-fg-muted">{LEVEL_LABEL[l.level]}</dt>
              <dd className="mt-0.5 text-lg font-semibold">
                {l.played ? `${l.right} of ${l.played}` : 'Not reached'}
              </dd>
              {l.meanMs !== null && (
                <dd className="text-xs text-fg-muted">{seconds(l.meanMs)} an answer</dd>
              )}
            </div>
          ))}
        </dl>
      </ReviewSection>
      <ReviewSection
        title={s.missed.length ? 'The grids you missed, worked out' : 'No grid missed'}
      >
        {s.missed.length === 0 ? (
          <p className="text-fg-muted">Every grid you reached was answered right.</p>
        ) : (
          <ol className="divide-y divide-border" data-testid="ms-missed">
            {missed.map((m) => (
              <li
                key={m.index}
                className="flex flex-col gap-3 py-3 first:pt-0 sm:flex-row sm:items-start"
                data-testid="ms-review-item"
              >
                <Board
                  side={side}
                  cells={reviewCells(m)}
                  small
                  className={cn('shrink-0', side === 5 ? 'w-44' : 'w-36')}
                />
                <div className="min-w-0">
                  <p className="font-medium">
                    Grid {m.index + 1} · {LEVEL_LABEL[m.level] ?? ''}
                  </p>
                  <p className="text-xs text-fg-muted">
                    {m.mark === 'skipped'
                      ? 'Skipped'
                      : `You picked the ${shapeName(m.item.given ?? 0).toLowerCase()}`}
                    ; it was the {shapeName(m.answer).toLowerCase()} · {seconds(m.item.ms)}
                  </p>
                  {m.explanation && <Deduction e={m.explanation} side={side} />}
                </div>
              </li>
            ))}
          </ol>
        )}
        {s.missed.length > MISSED_SHOWN && (
          <p className="mt-2 text-xs text-fg-muted">
            And {s.missed.length - MISSED_SHOWN} more missed.
          </p>
        )}
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="ms-advice">
          {s.advice.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<MissingShapeResult>({
  spec: missingShape,
  Play,
  Review,
  summarize(result, mode) {
    const s = reviewRun(result, mode);
    return `${s.right} right, ${s.wrong} wrong, ${s.skipped} skipped`;
  },
  rules(mode) {
    const n = sideOf(mode);
    const minutes = clockOf(mode) / 60_000;
    return [
      `Every row and every column of the ${n} × ${n} grid holds each of ${n} shapes once. Some are given; one empty cell is marked with a question mark.`,
      `Pick the shape that must go there, with a tap or keys 1 to ${n}. The givens always settle it: early grids by the marked cell's own row and column, later ones once you work out another cell or two.`,
      `${minutes} minutes on the clock. A right answer scores a point and a wrong one loses a point; a skip (S) scores nothing.`,
    ];
  },
});
