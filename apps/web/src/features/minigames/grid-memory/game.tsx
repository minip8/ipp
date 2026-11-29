'use client';
/**
 * Grid memory: the play screen and the review. The stage is a square of fixed size (the
 * countdown, then the grid, whichever its side), with a prompt line above and the mark and Give
 * up below, so nothing moves as the run goes from one round to the next. Cells are tapped, or
 * reached with the arrow keys and tapped with Space or Enter.
 */
import { type GridMemoryResult, type GridMemoryRound, gridMemory } from '@ipp/contracts';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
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
import { Cell, CellFace, type CellLook, cellClass, MiniGrid } from './board';
import {
  advice,
  initRun,
  litCells,
  missReason,
  type RunState,
  resultOf,
  roundMarks,
  runReducer,
  spanSoFar,
  summarize,
} from './logic';

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** How each cell of the grid looks right now, and the order numbers shown on it. */
function looksOf(s: RunState): { looks: CellLook[]; labels: (number | undefined)[] } {
  const side = s.round?.side ?? 4;
  const looks: CellLook[] = Array.from({ length: side * side }, () => 'idle');
  const labels: (number | undefined)[] = [];
  const last = s.rounds.at(-1);
  if (s.phase === 'showing') {
    const lit = litCells(s);
    for (const c of lit.decoys) looks[c] = 'decoy';
    for (const c of lit.targets) looks[c] = 'lit';
  } else if (s.phase === 'recall') {
    s.taps.forEach((c, i) => {
      looks[c] = 'tapped';
      if (s.mode === 'sequence') labels[c] = i + 1;
    });
  } else if ((s.phase === 'feedback' || s.phase === 'over') && last && s.round) {
    roundMarks(last, s.mode).forEach((m, i) => {
      if (m) looks[i] = m;
    });
    if (s.mode === 'sequence')
      last.targets.forEach((c, i) => {
        labels[c] = i + 1;
      });
  }
  return { looks, labels };
}

function Play({ mode, seed, onOver }: PlayProps<GridMemoryResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(
    useCallback((t: number) => dispatch({ type: 'tick', now: t }), []),
    50,
  );
  const [keysUsed, setKeysUsed] = useState(false);

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  useGameKeys((key) => {
    const arrow = ARROWS[key];
    if (arrow) {
      setKeysUsed(true);
      dispatch({ type: 'move', dx: arrow[0], dy: arrow[1] });
    } else if (key === ' ' || key === 'Enter') {
      // The first press only shows where the focus is.
      if (keysUsed) dispatch({ type: 'tapFocus', now: now() });
      setKeysUsed(true);
    } else if (key === 'g' || key === 'G') dispatch({ type: 'giveUp', now: now() });
    else return false;
    return true;
  });

  // The keyboard's focus follows the game's, so a screen reader reads the cell the arrows are on.
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (keysUsed && state.phase !== 'countdown') cells.current[state.focus]?.focus();
  }, [keysUsed, state.focus, state.phase]);

  const round = state.round;
  const size = round?.targets.length ?? 0;
  const recalling = state.phase === 'recall';
  const last = state.rounds.at(-1);
  const marked = state.phase === 'feedback' && last ? last : null;
  const recalled = marked ? !summarize({ rounds: [marked] }, mode).missed.length : false;
  const number = state.rounds.length + (state.phase === 'feedback' ? 0 : 1);
  const { looks, labels } = looksOf(state);
  const hasDecoys = (round?.decoys.length ?? 0) > 0;

  const prompt =
    state.phase === 'showing'
      ? mode === 'sequence'
        ? 'Watch the order'
        : hasDecoys
          ? 'Remember the solid cells, not the striped'
          : 'Remember the lit cells'
      : state.phase === 'blank'
        ? 'Get ready to tap'
        : recalling
          ? mode === 'sequence'
            ? `Tap them in order · ${state.taps.length} of ${size}`
            : `Tap the cells you saw · ${state.taps.length} of ${size}`
          : '';

  return (
    <PlayFrame
      title={gridMemory.title}
      status={state.phase === 'countdown' ? undefined : `Round ${number} · ${size} cells`}
      score={spanSoFar(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mx-auto mt-4 w-full max-w-[26rem] sm:mt-8">
        <p
          className="h-6 truncate text-center text-sm text-fg-muted tabular"
          data-testid="grid-prompt"
        >
          {prompt}
        </p>
        <div className="mt-2 aspect-square w-full">
          {state.phase === 'countdown' || !round ? (
            <Countdown digit={state.frame} className="h-full" />
          ) : (
            <div
              className="grid h-full w-full gap-1.5 sm:gap-2"
              style={{
                gridTemplateColumns: `repeat(${round.side}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${round.side}, minmax(0, 1fr))`,
              }}
              data-testid="grid-board"
              data-side={round.side}
              data-phase={state.phase}
            >
              {looks.map((look, i) => (
                <Cell
                  // biome-ignore lint/suspicious/noArrayIndexKey: cells are positions
                  key={i}
                  ref={(el) => {
                    cells.current[i] = el;
                  }}
                  index={i}
                  side={round.side}
                  look={look}
                  label={labels[i]}
                  focused={state.focus === i}
                  showFocus={keysUsed && recalling}
                  onTap={() => dispatch({ type: 'tap', cell: i, now: now() })}
                />
              ))}
            </div>
          )}
        </div>
        <div className="mt-3 flex h-12 items-center gap-3">
          <div className="min-w-0 flex-1" data-testid="grid-feedback">
            {marked && (
              <Mark outcome={recalled ? 'right' : 'wrong'}>
                {recalled ? 'Recalled' : missReason(marked, mode)}
              </Mark>
            )}
          </div>
          <ChoiceButton
            keys="G"
            className="min-h-11 shrink-0 pr-9 text-sm max-sm:pr-3"
            disabled={!recalling}
            onClick={() => dispatch({ type: 'giveUp', now: now() })}
            data-testid="grid-give-up"
          >
            Give up
          </ChoiceButton>
        </div>
        <p className="mt-1 text-center text-xs text-fg-subtle max-sm:hidden">
          Arrow keys move, Space or Enter taps
        </p>
      </div>
      <LiveRegion>
        {state.phase === 'showing'
          ? mode === 'sequence'
            ? `Round of ${size} cells, one at a time.`
            : `Round of ${size} cells${hasDecoys ? ', with striped decoys' : ''}.`
          : recalling
            ? `${state.taps.length} of ${size} tapped.`
            : marked
              ? recalled
                ? 'Recalled.'
                : `Missed: ${missReason(marked, mode).toLowerCase()}.`
              : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Legend({ mode }: { mode: string }) {
  const items: [CellLook, string][] = [
    ['hit', 'tapped right'],
    ['missed', 'not tapped'],
    ['wrong', 'wrong tap'],
  ];
  if (mode === 'pattern') items.push(['decoy', 'decoy']);
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-fg-muted">
      {items.map(([look, words]) => (
        <li key={look} className="flex items-center gap-1.5">
          <span className={`${cellClass(look)} size-4 rounded-[3px] border`} aria-hidden>
            <CellFace look={look} small />
          </span>
          {words}
        </li>
      ))}
    </ul>
  );
}

function MissedRound({ round, mode }: { round: GridMemoryRound; mode: string }) {
  const looks = roundMarks(round, mode).map((m) => m ?? 'idle');
  const labels: (number | undefined)[] = [];
  if (mode === 'sequence')
    round.targets.forEach((c, i) => {
      labels[c] = i + 1;
    });
  return (
    <li className="flex flex-col gap-1.5">
      <MiniGrid side={round.side} looks={looks} labels={labels} />
      <span className="text-xs text-fg-muted tabular">
        {round.targets.length} cells · {missReason(round, mode)}
      </span>
    </li>
  );
}

function Review({ mode, result }: { mode: string; result: GridMemoryResult }) {
  const s = summarize(result, mode);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Span', value: s.span, note: 'most cells recalled' },
            { label: 'Rounds', value: s.rounds },
            { label: 'Recalled', value: s.recalled, tone: 'ok' },
            { label: 'Missed', value: s.missed.length, tone: 'bad' },
          ]}
        />
      </div>
      {s.missed.length > 0 && (
        <ReviewSection title="Missed rounds">
          <ul className="flex flex-wrap gap-x-5 gap-y-4" data-testid="grid-missed">
            {s.missed.map((r, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's rounds never reorder
              <MissedRound key={i} round={r} mode={mode} />
            ))}
          </ul>
          <Legend mode={mode} />
        </ReviewSection>
      )}
      <ReviewSection title="What to work on">
        <p className="text-fg-muted" data-testid="grid-advice">
          {advice(s, mode)}
        </p>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<GridMemoryResult>({
  spec: gridMemory,
  Play,
  Review,
  summarize(result, mode) {
    const s = summarize(result, mode);
    return `${s.recalled} of ${s.rounds} rounds recalled`;
  },
  rules: (mode) =>
    mode === 'sequence'
      ? [
          'Cells of the grid light up one after another, then the grid goes blank.',
          'Tap them back in the same order. A tap out of order ends the round.',
          'A round recalled adds a cell to the next; two misses at one size end the run.',
          'Your score is your span: the most cells you recalled in one round.',
        ]
      : [
          'Cells of the grid light up together for a moment, then go dark. Tap them back in any order.',
          'From five cells on, some rounds also show striped decoys with a cross: tapping one, or any cell that was not lit, ends the round.',
          'A round recalled adds a cell to the next; two misses at one size end the run.',
          'Your score is your span: the most cells you recalled in one round.',
        ],
});
