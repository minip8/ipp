'use client';
import {
  type OrderBookInstrument,
  type OrderBookResult,
  orderBook,
  orderBookCorrect,
  orderBookRules,
  orderBookWrong,
} from '@ipp/contracts';
import { CheckIcon, MinusIcon, XIcon } from 'lucide-react';
import { type ReactNode, useCallback, useReducer } from 'react';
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
  adviceOf,
  answerWords,
  initRun,
  instrumentName,
  isProduct,
  MAX_QTY,
  noteText,
  PENALTY_MS,
  PRODUCTS,
  positionValue,
  practiceReducer,
  practiceRun,
  type RunAction,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  scoreOf,
  signed,
} from './logic';

const PRODUCT_TONE = [
  'border-accent/40 bg-accent-soft text-accent-text',
  'border-ok/40 bg-ok-soft text-ok-text',
  'border-warn/40 bg-warn-soft text-warn-text',
];

function ProductTile({ p, className }: { p: number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex size-6 shrink-0 items-center justify-center rounded-md border text-sm font-semibold',
        PRODUCT_TONE[p],
        className,
      )}
      aria-hidden
    >
      {PRODUCTS[p]}
    </span>
  );
}

function Composition({ counts }: { counts: readonly number[] }) {
  const terms = counts.flatMap((c, p) => (c > 0 ? [[c, p] as const] : []));
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium" aria-hidden>
      {terms.map(([c, p], k) => (
        <span key={p} className="inline-flex items-center gap-1">
          {k > 0 && <span className="text-fg-subtle">+</span>}
          {c > 1 && <span className="tabular">{c}</span>}
          <ProductTile p={p} />
        </span>
      ))}
    </span>
  );
}

function Card({
  ins,
  index,
  qty,
  selected,
  active,
  dispatch,
}: {
  ins: OrderBookInstrument;
  index: number;
  qty: number;
  selected: boolean;
  active: boolean;
  dispatch: (a: RunAction) => void;
}) {
  const name = instrumentName(ins);
  // At a limit a button is only marked disabled: really disabled it would lose focus, and the next
  // Enter would submit the position. The reducer refuses the trade.
  const trade =
    'flex-col gap-0 py-1.5 aria-disabled:cursor-default aria-disabled:bg-surface aria-disabled:opacity-60';
  return (
    <li
      className={cn(
        'rounded-lg border bg-surface p-2.5 sm:p-3',
        selected && active ? 'border-accent/70 ring-1 ring-accent/40' : 'border-border',
      )}
      data-testid={`ob-card-${index}`}
      aria-label={isProduct(ins) ? `Product ${name}` : `Bundle ${name}`}
    >
      <div className="flex h-7 items-center gap-2">
        <Composition counts={ins.counts} />
        <span className="text-xs text-fg-muted">{isProduct(ins) ? 'product' : 'bundle'}</span>
        <Kbd keys={String(index + 1)} className="ml-auto max-sm:hidden" aria-hidden />
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <ChoiceButton
          className={trade}
          disabled={!active}
          aria-disabled={qty > 0 || qty <= -MAX_QTY}
          onClick={() => dispatch({ type: 'sell', index })}
          data-testid={`ob-sell-${index}`}
          aria-label={`Sell ${name} at ${ins.bid}`}
        >
          <span className="text-xs font-normal text-fg-muted">Sell at</span>
          <span className="text-lg leading-6 font-semibold">{ins.bid}</span>
        </ChoiceButton>
        <div className="flex items-center gap-1">
          <span
            className={cn(
              'w-8 text-center text-lg font-semibold tabular',
              qty === 0 ? 'text-fg-subtle' : qty > 0 ? 'text-ok-text' : 'text-bad-text',
            )}
            data-testid={`ob-qty-${index}`}
          >
            {qty === 0 ? '0' : signed(qty)}
          </span>
          <button
            type="button"
            className="touch-hit flex size-11 items-center justify-center rounded-md border border-border bg-surface-2 text-fg-muted transition-colors hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40 aria-disabled:cursor-default aria-disabled:bg-surface-2 aria-disabled:opacity-40"
            disabled={!active}
            aria-disabled={qty === 0}
            onClick={() => dispatch({ type: 'back', index })}
            aria-label={`Take back one ${name}`}
            data-testid={`ob-back-${index}`}
          >
            <MinusIcon className="size-4" aria-hidden />
          </button>
        </div>
        <ChoiceButton
          className={trade}
          disabled={!active}
          aria-disabled={qty < 0 || qty >= MAX_QTY}
          onClick={() => dispatch({ type: 'buy', index })}
          data-testid={`ob-buy-${index}`}
          aria-label={`Buy ${name} at ${ins.ask}`}
        >
          <span className="text-xs font-normal text-fg-muted">Buy at</span>
          <span className="text-lg leading-6 font-semibold">{ins.ask}</span>
        </ChoiceButton>
      </div>
    </li>
  );
}

function markOf(s: RunState) {
  if (s.phase === 'feedback' && s.last) {
    if (s.last.ending === 'solved') return <Mark outcome="right">{`Solved: +${s.last.cash}`}</Mark>;
    if (s.last.ending === 'none') return <Mark outcome="right">Right: nothing to do</Mark>;
    return <Mark outcome="skipped">Skipped</Mark>;
  }
  if (s.note)
    return (
      <Mark outcome="wrong">{`${noteText(s.note)} · ${PENALTY_MS / 1000} s off the clock`}</Mark>
    );
  return null;
}

const puzzleWords = (s: RunState) =>
  s.phase === 'puzzle' && s.puzzle
    ? `Puzzle ${s.index + 1}: ${s.puzzle.instruments
        .map((i) => `${instrumentName(i)}, sell at ${i.bid}, buy at ${i.ask}`)
        .join('; ')}.`
    : '';

function markWords(s: RunState): string {
  if (s.phase === 'feedback' && s.last)
    return s.last.ending === 'solved'
      ? `Solved: plus ${s.last.cash}.`
      : s.last.ending === 'none'
        ? 'Right: nothing to do.'
        : 'Skipped.';
  if (s.note) return `${noteText(s.note)}. Five seconds off the clock.`;
  return puzzleWords(s);
}

interface BoardProps {
  state: RunState;
  dispatch: (a: RunAction) => void;
}

function useBoardKeys(state: RunState, dispatch: BoardProps['dispatch']) {
  useGameKeys((key) => {
    const k = key.length === 1 ? key.toLowerCase() : key;
    const i = state.selected;
    if (/^[1-5]$/.test(k)) dispatch({ type: 'select', index: Number(k) - 1 });
    else if (k === 'ArrowRight') dispatch({ type: 'move', by: 1 });
    else if (k === 'ArrowLeft') dispatch({ type: 'move', by: -1 });
    else if (k === 'b' || k === 'ArrowUp') dispatch({ type: 'buy', index: i });
    else if (k === 's' || k === 'ArrowDown') dispatch({ type: 'sell', index: i });
    else if (k === 'Backspace' || k === '-') dispatch({ type: 'back', index: i });
    else if (k === 'c') dispatch({ type: 'clear' });
    else if (k === 'Enter') dispatch({ type: 'submit', now: now() });
    else if (k === 'n') dispatch({ type: 'none', now: now() });
    else if (k === 'x') dispatch({ type: 'skip', now: now() });
    else return false;
    return true;
  });
}

function Board({ state, dispatch, mark }: BoardProps & { mark: ReactNode }) {
  const { puzzle } = state;
  if (!puzzle) return null;
  const { products } = puzzle;
  const active = state.phase === 'puzzle';
  const value = positionValue(state);
  const traded = state.position.some((q) => q !== 0);
  return (
    <>
      <ul
        className="mt-4 grid content-start gap-2 sm:mt-6 sm:min-h-[15.75rem] sm:grid-cols-2 sm:gap-3 lg:grid-cols-3"
        data-testid="ob-cards"
        aria-label="Instruments"
      >
        {puzzle.instruments.map((ins, i) => (
          <Card
            // biome-ignore lint/suspicious/noArrayIndexKey: a puzzle's instruments never reorder
            key={`${state.index}-${i}`}
            ins={ins}
            index={i}
            qty={state.position[i] ?? 0}
            selected={state.selected === i}
            active={active}
            dispatch={dispatch}
          />
        ))}
      </ul>
      <div
        className="sticky bottom-0 z-10 -mx-4 mt-3 border-t border-border bg-bg px-4 pt-2.5 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:mt-4 sm:rounded-lg sm:border sm:bg-surface-2 sm:p-4"
        data-testid="ob-panel"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4">
          <span className="text-xs text-fg-muted max-sm:sr-only">Position</span>
          <span className="flex items-center gap-2 sm:gap-3" data-testid="ob-net">
            {value.net.slice(0, products).map((n, p) => (
              <span
                key={PRODUCTS[p]}
                className="inline-flex items-center gap-1"
                data-testid={`ob-net-${PRODUCTS[p]}`}
              >
                <ProductTile p={p} className="size-5 text-xs" />
                <span className="sr-only">{PRODUCTS[p]}</span>
                <span
                  className={cn(
                    'w-6 font-semibold tabular',
                    n === 0 ? 'text-fg-subtle' : 'text-warn-text',
                  )}
                >
                  {n === 0 ? '0' : signed(n)}
                </span>
              </span>
            ))}
          </span>
          <span className="inline-flex items-baseline gap-1.5">
            <span className="text-xs text-fg-muted">Cash</span>
            <span
              className={cn(
                'font-semibold tabular',
                value.cash > 0
                  ? 'text-ok-text'
                  : value.cash < 0
                    ? 'text-bad-text'
                    : 'text-fg-subtle',
              )}
              data-testid="ob-cash"
            >
              {value.cash === 0 ? '0' : signed(value.cash)}
            </span>
          </span>
          <button
            type="button"
            className="touch-hit ml-auto inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40"
            disabled={!active || !traded}
            onClick={() => dispatch({ type: 'clear' })}
            data-testid="ob-clear"
          >
            Clear
            <Kbd keys="C" className="max-sm:hidden" aria-hidden />
          </button>
        </div>
        <div className="mt-1 flex h-6 min-w-0 items-center" data-testid="ob-mark">
          {mark}
        </div>
        <div className="mt-1.5 grid grid-cols-[1.2fr_1.2fr_0.8fr] gap-2 sm:flex">
          <ChoiceButton
            keys="Enter"
            className="border-accent/60 bg-accent-soft/50 sm:min-w-40 sm:pr-14"
            disabled={!active || !traded}
            onClick={() => dispatch({ type: 'submit', now: now() })}
            data-testid="ob-submit"
          >
            Submit
          </ChoiceButton>
          <ChoiceButton
            keys="N"
            className="sm:min-w-40 sm:pr-8"
            disabled={!active}
            onClick={() => dispatch({ type: 'none', now: now() })}
            data-testid="ob-none"
          >
            No arbitrage
          </ChoiceButton>
          <ChoiceButton
            keys="X"
            className="text-fg-muted sm:ml-auto sm:min-w-28 sm:pr-8"
            disabled={!active}
            onClick={() => dispatch({ type: 'skip', now: now() })}
            data-testid="ob-skip"
          >
            Skip
          </ChoiceButton>
        </div>
        <p className="mt-3 text-xs text-fg-subtle max-sm:hidden">
          Keys: 1–{puzzle.instruments.length} or the side arrows choose a card, B or ↑ buys, S or ↓
          sells, Backspace takes one back.
        </p>
      </div>
    </>
  );
}

function Play({ mode, seed, onOver }: PlayProps<OrderBookResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  useReportOver(state, resultOf, onOver);

  useBoardKeys(state, dispatch);

  const rules = orderBookRules(mode);

  return (
    <PlayFrame
      title={orderBook.title}
      wide
      clock={{ remainingMs: state.remainingMs, totalMs: rules.clockMs }}
      status={
        state.phase === 'countdown' ? undefined : `Puzzle ${state.index + 1} of ${rules.puzzles}`
      }
      score={scoreOf(state)}
      onStop={() => dispatch({ type: 'stop', now: now() })}
    >
      {state.phase === 'countdown' ? (
        <Countdown digit={state.frame} className="mt-6 sm:mt-10" />
      ) : (
        <Board state={state} dispatch={dispatch} mark={markOf(state)} />
      )}
      <LiveRegion>{markWords(state)}</LiveRegion>
    </PlayFrame>
  );
}

function Practice({ mode, seed, onStart, onLeave }: PracticeProps) {
  const [state, dispatch] = useReducer(practiceReducer, null, () => practiceRun(mode, seed));
  useBoardKeys(state, dispatch);
  const last = state.phase === 'feedback' ? state.last : null;
  const note = state.note && noteText(state.note);
  return (
    <PracticeFrame
      title={orderBook.title}
      wide
      index={state.index}
      spoken={note ? `${note}.` : puzzleWords(state)}
      mark={
        last && {
          outcome: last.ending === 'skipped' ? 'skipped' : 'right',
          text: markWords(state).replace(/\.$/, ''),
          why: state.puzzle && `${answerWords(state.puzzle.instruments)}.`,
        }
      }
      onNext={() => dispatch({ type: 'next' })}
      onStart={onStart}
      onLeave={onLeave}
    >
      <Board state={state} dispatch={dispatch} mark={note && <Mark outcome="wrong">{note}</Mark>} />
    </PracticeFrame>
  );
}

const ENDING_WORDS: Record<string, string> = {
  skipped: 'Skipped',
  unfinished: 'Unfinished',
};

function Review({ result }: { mode: string; result: OrderBookResult }) {
  const v = reviewOf(result);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Correct', value: v.correct, note: `of ${result.puzzles.length}`, tone: 'ok' },
            {
              label: 'Wrong attempts',
              value: v.wrong,
              note: v.wrong > 0 ? `${v.penaltyMs / 1000} s off the clock` : undefined,
              tone: 'bad',
            },
            { label: 'Skipped', value: v.skipped },
            {
              label: 'Time per correct',
              value: v.avgCorrectMs === null ? '–' : `${(v.avgCorrectMs / 1000).toFixed(1)} s`,
              note: 'on average',
            },
          ]}
        />
      </div>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="ob-advice">
          {adviceOf(v).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </ReviewSection>
      {v.toLookAt.length > 0 && (
        <ReviewSection title="Puzzles to look at">
          <FoldList items={v.toLookAt} className="divide-y divide-border" testId="ob-review-items">
            {({ index, puzzle, answer }) => {
              const right = orderBookCorrect(puzzle);
              const wrong = orderBookWrong(puzzle);
              return (
                <li key={index} className="py-2.5">
                  <p className="flex items-center gap-2">
                    {right ? (
                      <CheckIcon className="size-3.5 shrink-0 text-ok" aria-label="Right" />
                    ) : (
                      <XIcon className="size-3.5 shrink-0 text-bad" aria-label="Not answered" />
                    )}
                    <span className="font-medium">Puzzle {index + 1}</span>
                    <span className="text-fg-muted">
                      {ENDING_WORDS[puzzle.ending] ?? 'Answered'}
                      {wrong > 0 && ` after ${wrong} wrong ${wrong === 1 ? 'attempt' : 'attempts'}`}
                    </span>
                  </p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted tabular">
                    {puzzle.instruments.map((ins, k) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: fixed order
                      <span key={k}>
                        <span className="font-medium text-fg">{instrumentName(ins)}</span> sell{' '}
                        {ins.bid} · buy {ins.ask}
                      </span>
                    ))}
                  </p>
                  <p className="mt-1">{answer}</p>
                </li>
              );
            }}
          </FoldList>
        </ReviewSection>
      )}
    </>
  );
}

export default defineMinigameModule<OrderBookResult>({
  spec: orderBook,
  Play,
  Review,
  Practice,
  summarize(result) {
    const v = reviewOf(result);
    return `${v.correct} of ${result.puzzles.length} right · ${v.wrong} wrong ${v.wrong === 1 ? 'attempt' : 'attempts'}`;
  },
  rules(mode) {
    const r = orderBookRules(mode);
    return [
      'Each card is a product (A, B, C) or a bundle of them. Buy at the higher price, sell at the lower; you may sell what you do not hold.',
      'Find trades that leave every product flat with money in hand and press Submit. If there are none, press No arbitrage.',
      `Each right answer scores 1. A wrong submit or a wrong No arbitrage costs ${PENALTY_MS / 1000} seconds; Skip moves on for nothing.`,
      `${r.clockMs / 60_000} minutes, up to ${r.puzzles} puzzles.`,
    ];
  },
});
