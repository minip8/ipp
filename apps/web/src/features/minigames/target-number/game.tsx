'use client';
/**
 * Target number: the play screen and the review. The stage has a fixed height (the target, four
 * tile slots, the operators, Undo / Reset / Skip and the line of the mark), so nothing moves as
 * tiles merge or a puzzle ends. Everything is a tap, and every tap has a key.
 */
import {
  type TargetNumberOp,
  type TargetNumberRat,
  type TargetNumberResult,
  targetNumber,
} from '@ipp/contracts';
import { CheckIcon, MinusIcon, TimerOffIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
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
  advice,
  canSkip,
  FAST_MS,
  initRun,
  PUZZLE_MS,
  puzzleOf,
  resultOf,
  runReducer,
  scoreOf,
  solutionFor,
  summarize,
} from './logic';
import { formatValue, opSymbol } from './solver';

const OPS: { op: TargetNumberOp; key: string; label: string }[] = [
  { op: '+', key: '+', label: 'Add' },
  { op: '-', key: '−', label: 'Subtract' },
  { op: '*', key: '*', label: 'Multiply' },
  { op: '/', key: '/', label: 'Divide' },
];

const KEY_OPS: Record<string, TargetNumberOp> = {
  '+': '+',
  '-': '-',
  '*': '*',
  x: '*',
  X: '*',
  '/': '/',
};

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** A value on a tile: whole numbers large, fractions stacked. */
function Value({ v }: { v: TargetNumberRat }) {
  if (v.d === 1)
    return <span className="text-3xl font-semibold sm:text-4xl">{formatValue(v)}</span>;
  return (
    <span className="inline-flex flex-col items-center text-lg leading-tight font-semibold sm:text-xl">
      <span>
        {v.n < 0 ? '−' : ''}
        {Math.abs(v.n)}
      </span>
      <span aria-hidden className="h-px w-full bg-current" />
      <span>{v.d}</span>
    </span>
  );
}

/**
 * The key of an operator, in the corner as the kit's key hints are (the kit's `Kbd` reads "+" as
 * a chord, so the operators draw their own).
 */
function KeyHint({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden
      className="absolute top-1.5 right-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-border-strong bg-surface-2 px-1 font-sans text-2xs leading-none font-medium text-fg-muted shadow-[0_1px_0_var(--border-strong)] max-sm:hidden"
    >
      {children}
    </kbd>
  );
}

const valueLabel = (v: TargetNumberRat) =>
  v.d === 1 ? formatValue(v) : `${formatValue(v).replace('/', ' over ')}`;

function Play({ mode, seed, onOver }: PlayProps<TargetNumberResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const tap = (position: number) => dispatch({ type: 'tile', position, now: now() });
  useGameKeys((key) => {
    const op = KEY_OPS[key];
    if (/^[1-4]$/.test(key)) tap(Number(key) - 1);
    else if (op) dispatch({ type: 'op', op });
    else if (key === 'Backspace' || key === 'u' || key === 'U') dispatch({ type: 'undo' });
    else if (key === 'r' || key === 'R') dispatch({ type: 'reset' });
    else if (key === 's' || key === 'S') dispatch({ type: 'skip', now: now() });
    else return false;
    return true;
  });

  const puzzle = puzzleOf(state);
  const playing = state.phase === 'puzzle';
  const feedback = state.phase === 'feedback' ? (state.puzzles.at(-1) ?? null) : null;
  const solution = useMemo(
    () =>
      feedback && feedback.ending !== 'solved'
        ? solutionFor(feedback.numbers, feedback.target).text
        : null,
    [feedback],
  );
  const skip = canSkip(state);
  const tiles = state.board.tiles;
  const selected = playing ? state.selected : null;

  return (
    <PlayFrame
      title={targetNumber.title}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Puzzle ${state.index + 1} of ${state.deck.length}`
      }
      clock={
        state.phase === 'countdown'
          ? undefined
          : {
              // Held where the puzzle ended while its mark shows.
              remainingMs: playing ? state.frame * 1000 : feedback ? PUZZLE_MS - feedback.ms : 0,
              totalMs: PUZZLE_MS,
            }
      }
      score={scoreOf(state)}
      onStop={() => dispatch({ type: 'stop', now: now() })}
    >
      <div className="mt-6 h-[27rem] sm:mt-10 sm:h-[28rem]">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} />
        ) : (
          <div className="flex flex-col items-center">
            <p className="text-sm text-fg-muted">Make</p>
            <p
              className="text-[3.25rem] leading-tight font-semibold tracking-tight text-accent-text tabular"
              data-testid="tn-target"
            >
              {puzzle.target}
            </p>
            <div
              className="mt-4 grid w-full max-w-md grid-cols-4 gap-2 sm:gap-3"
              data-testid="tn-tiles"
            >
              {[0, 1, 2, 3].map((i) => {
                const tile = tiles[i];
                if (!tile)
                  return (
                    <div
                      key={`empty-${i}`}
                      aria-hidden
                      className="h-20 rounded-md border border-dashed border-border sm:h-24"
                    />
                  );
                const solvedTile = feedback?.ending === 'solved' && tiles.length === 1;
                return (
                  <ChoiceButton
                    key={tile.id}
                    keys={String(i + 1)}
                    selected={selected === i}
                    tone={solvedTile ? 'right' : undefined}
                    disabled={!playing}
                    onClick={() => tap(i)}
                    aria-label={`Tile ${i + 1}: ${valueLabel(tile.value)}`}
                    data-testid={`tn-tile-${i}`}
                    data-value={formatValue(tile.value)}
                    className={cn('h-20 sm:h-24', selected === i && 'ring-2 ring-accent/60')}
                  >
                    <Value v={tile.value} />
                  </ChoiceButton>
                );
              })}
            </div>
            <div className="mt-3 grid w-full max-w-md grid-cols-4 gap-2 sm:gap-3">
              {OPS.map((o) => (
                <ChoiceButton
                  key={o.op}
                  selected={playing && state.op === o.op}
                  disabled={!playing || state.selected === null}
                  onClick={() => dispatch({ type: 'op', op: o.op })}
                  aria-label={o.label}
                  data-testid={`tn-op-${o.label.toLowerCase()}`}
                  className="text-2xl"
                >
                  {opSymbol(o.op)}
                  <KeyHint>{o.key}</KeyHint>
                </ChoiceButton>
              ))}
            </div>
            <div className="mt-3 grid w-full max-w-md grid-cols-3 gap-2 sm:gap-3">
              <ChoiceButton
                keys="U"
                disabled={!playing || state.undo.length === 0}
                onClick={() => dispatch({ type: 'undo' })}
                data-testid="tn-undo"
                className="text-sm"
              >
                Undo
              </ChoiceButton>
              <ChoiceButton
                keys="R"
                disabled={!playing || state.undo.length === 0}
                onClick={() => dispatch({ type: 'reset' })}
                data-testid="tn-reset"
                className="text-sm"
              >
                Reset
              </ChoiceButton>
              <ChoiceButton
                keys="S"
                disabled={!skip}
                onClick={() => dispatch({ type: 'skip', now: now() })}
                data-testid="tn-skip"
                className={cn('text-sm', !skip && 'invisible')}
                aria-hidden={!skip}
                tabIndex={skip ? undefined : -1}
              >
                Skip
              </ChoiceButton>
            </div>
            <div
              className="mt-4 flex min-h-12 w-full max-w-md flex-col items-center gap-1 text-center"
              data-testid="tn-line"
            >
              {feedback ? (
                <div data-testid="tn-feedback" className="flex flex-col items-center gap-1">
                  <Mark
                    outcome={
                      feedback.ending === 'solved'
                        ? 'right'
                        : feedback.ending === 'timeout'
                          ? 'wrong'
                          : 'skipped'
                    }
                  >
                    {feedback.ending === 'solved'
                      ? `Solved in ${seconds(feedback.ms)}${feedback.ms <= FAST_MS ? ', 3 points' : ', 2 points'}`
                      : feedback.ending === 'timeout'
                        ? 'Time ran out'
                        : 'Skipped'}
                  </Mark>
                  {solution && (
                    <p className="text-sm font-medium tabular" data-testid="tn-solution">
                      {solution}
                    </p>
                  )}
                </div>
              ) : state.notice ? (
                <p className="text-sm text-warn-text" data-testid="tn-notice">
                  {state.notice}
                </p>
              ) : (
                <p className="text-sm text-fg-subtle max-sm:hidden">
                  Tap a tile, an operator, then another tile. Use all four.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
      <LiveRegion>
        {feedback
          ? feedback.ending === 'solved'
            ? `Solved in ${seconds(feedback.ms)}.`
            : `${feedback.ending === 'timeout' ? 'Time ran out' : 'Skipped'}. ${solution ?? ''}`
          : state.notice
            ? state.notice
            : playing
              ? `Make ${puzzle.target} from ${tiles.map((t) => valueLabel(t.value)).join(', ')}.`
              : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

const ENDING_ICON = {
  solved: <CheckIcon className="size-3.5 shrink-0 self-center text-ok" aria-label="Solved" />,
  skipped: (
    <MinusIcon className="size-3.5 shrink-0 self-center text-fg-subtle" aria-label="Skipped" />
  ),
  timeout: (
    <TimerOffIcon className="size-3.5 shrink-0 self-center text-bad" aria-label="Time ran out" />
  ),
  stopped: (
    <MinusIcon className="size-3.5 shrink-0 self-center text-fg-subtle" aria-label="Stopped" />
  ),
} as const;

const ENDING_WORD = {
  solved: '',
  skipped: 'skipped',
  timeout: 'time ran out',
  stopped: 'stopped',
} as const;

function Review({ mode, result }: { mode: string; result: TargetNumberResult }) {
  const s = useMemo(() => summarize(result), [result]);
  const missed = s.puzzles.filter((p) => p.ending !== 'solved');
  const solved = s.puzzles.filter((p) => p.ending === 'solved');
  const row = (p: (typeof s.puzzles)[number], i: number) => (
    <li
      key={`${i}-${p.numbers.join()}`}
      className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5 tabular"
    >
      {ENDING_ICON[p.ending]}
      <span className="w-28 shrink-0 text-xs text-fg-muted">
        {p.numbers.join(' ')} → {p.target}
      </span>
      <span className="min-w-0 font-medium break-words">{p.expression ?? 'No solution'}</span>
      <span className="ml-auto text-xs text-fg-muted">
        {p.ending === 'solved'
          ? `${seconds(p.ms)} · ${p.points} pts`
          : `${ENDING_WORD[p.ending]}${p.needsDivision ? ' · needs ÷' : ''}`}
      </span>
    </li>
  );
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Solved', value: `${s.solved} of ${s.puzzles.length}`, tone: 'ok' },
            { label: 'Within 20 s', value: s.fast, note: '1 extra point each' },
            {
              label: 'Average solve',
              value: s.averageMs === null ? '–' : seconds(s.averageMs),
            },
            { label: 'Missed', value: s.missed, note: 'skipped or timed out', tone: 'bad' },
          ]}
        />
      </div>
      {missed.length > 0 && (
        <ReviewSection title="Not solved: one way to do it">
          <ul className="divide-y divide-border" data-testid="tn-missed">
            {missed.map(row)}
          </ul>
        </ReviewSection>
      )}
      {solved.length > 0 && (
        <ReviewSection title="Solved: your way">
          <ul className="divide-y divide-border" data-testid="tn-solved">
            {solved.map(row)}
          </ul>
        </ReviewSection>
      )}
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="tn-advice">
          {advice(s, mode).map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<TargetNumberResult>({
  spec: targetNumber,
  Play,
  Review,
  summarize(result) {
    const s = summarize(result);
    return `${s.solved} of ${s.puzzles.length} solved, ${s.fast} within 20 s`;
  },
  rules: (mode) => [
    mode === 'mixed'
      ? 'Each puzzle has four numbers from 1 to 25 and a new target from 10 to 100.'
      : 'Each puzzle has four numbers from 1 to 13. Make 24.',
    'Tap a tile, an operator (+ − × ÷), then a second tile: they merge into their result. Use every number; fractions on the way are fine.',
    'Ten puzzles, 60 seconds each. Undo and Reset are free; Skip appears after 15 seconds and scores nothing.',
    'A solve is worth 2 points, 3 within 20 seconds: 30 at most.',
  ],
});
