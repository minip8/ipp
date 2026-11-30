'use client';
/**
 * Sliding blocks: the play screen and the review. The board is a square of six by six with an
 * opening on the right of the exit row; the key block carries an arrow towards it. Tap a block
 * to pick it up (or press its letter): the free cells in its line show as targets, and a tap on
 * one slides it there. A block can also be dragged along its line, or moved a cell at a time
 * with the arrow keys (steps of one block in a row are one move). The line above the board
 * holds the moves, a note or the mark, so nothing moves as the run goes.
 */
import {
  SLIDING_BLOCKS_PUZZLES,
  type SlidingBlocksResult,
  slidingBlocks,
  slidingBlocksClockMs,
  slidingBlocksRange,
  slidingBlocksSolution,
} from '@ipp/contracts';
import { ArrowRightIcon } from 'lucide-react';
import type * as React from 'react';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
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
  useGameKeys,
  useTicker,
} from '../shell/kit';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  type Block,
  blocksOf,
  clockMs,
  type Direction,
  dealNext,
  destinations,
  EXIT_ROW,
  formatSeconds,
  initRun,
  KEY,
  markOf,
  movesText,
  resultOf,
  runReducer,
  SIZE,
  scoreOf,
  summarize,
} from './logic';

const pct = (cells: number) => `${(cells * 100) / SIZE}%`;

/** Where a block sits on the board, in shares of its side. */
const placeOf = (b: Pick<Block, 'row' | 'col' | 'length' | 'vertical'>): React.CSSProperties => ({
  left: pct(b.col),
  top: pct(b.row),
  width: pct(b.vertical ? 1 : b.length),
  height: pct(b.vertical ? b.length : 1),
});

const describeBlock = (b: Block) =>
  `${b.letter === KEY ? 'Key block A' : `Block ${b.letter}`}, ${b.length} long, slides ${b.vertical ? 'up and down' : 'left and right'}`;

/** A block's face: the key is solid with an arrow to the exit, the others outlined with their letter. */
function BlockFace({
  block,
  selected,
  small,
}: {
  block: Block;
  selected?: boolean;
  small?: boolean;
}) {
  const key = block.letter === KEY;
  return (
    <span
      aria-hidden
      className={cn(
        'absolute flex items-center justify-center font-semibold shadow-sm transition-[box-shadow,background-color]',
        small
          ? 'inset-[1.5px] rounded-[3px] text-[10px]'
          : 'inset-[3px] rounded-md text-sm sm:inset-1',
        key
          ? 'bg-accent text-accent-fg'
          : selected
            ? 'border-2 border-accent bg-accent-soft text-fg'
            : 'border border-fg-subtle/60 bg-[color-mix(in_oklab,var(--fg-subtle)_28%,var(--surface-2))] text-fg',
        key && selected && 'ring-2 ring-fg ring-offset-2 ring-offset-surface-2',
      )}
    >
      {key ? (
        <ArrowRightIcon className={small ? 'size-3' : 'size-5'} strokeWidth={2.5} />
      ) : (
        block.letter
      )}
    </span>
  );
}

/**
 * The board's frame: the square, its faint cells, and the exit on the right of the exit row.
 * `children` are placed inside on the same grid. The play board is a group of controls; a small
 * one (the review's) is a picture.
 */
function Frame({
  small,
  label,
  className,
  children,
  data,
}: {
  small?: boolean;
  label: string;
  className?: string;
  children: React.ReactNode;
  /** Attributes for the tests: the board's state. */
  data?: { [attr: `data-${string}`]: string };
}) {
  const pad = small ? 3 : 6;
  const Board = small ? 'div' : 'fieldset';
  return (
    <div className={cn('relative flex items-center', small ? 'pr-2.5' : 'pr-6', className)}>
      <Board
        role={small ? 'img' : undefined}
        aria-label={label}
        className={cn(
          'relative aspect-square w-full border-border-strong bg-surface-2',
          small ? 'rounded-md border' : 'rounded-lg border-2',
        )}
        {...data}
      >
        {/* The opening in the frame where the key block leaves. */}
        <span
          aria-hidden
          className={cn('absolute bg-accent', small ? '-right-px w-[3px]' : '-right-[2px] w-1')}
          style={{
            top: `calc(${pad}px + (100% - ${2 * pad}px) * ${EXIT_ROW / SIZE})`,
            height: `calc((100% - ${2 * pad}px) / ${SIZE})`,
          }}
        />
        <div className="absolute" style={{ inset: pad }}>
          {Array.from({ length: SIZE * SIZE }, (_, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: the cells never change
              key={i}
              aria-hidden
              className="absolute"
              style={{
                left: pct(i % SIZE),
                top: pct(Math.floor(i / SIZE)),
                width: pct(1),
                height: pct(1),
              }}
            >
              <span
                className={cn(
                  'absolute bg-border/60',
                  small ? 'inset-[1.5px] rounded-[2px]' : 'inset-[3px] rounded-[5px] sm:inset-1',
                )}
              />
            </span>
          ))}
          {children}
        </div>
      </Board>
      <span
        aria-hidden
        className={cn('absolute right-0 flex items-center text-accent-text', small && 'hidden')}
        style={{ top: `calc(${pad}px + (100% - ${2 * pad}px) * ${(EXIT_ROW + 0.5) / SIZE})` }}
      >
        <ArrowRightIcon className="size-5 -translate-y-1/2" strokeWidth={2.5} />
      </span>
    </div>
  );
}

/** A board as a picture: the review's. */
function BoardPicture({ board, label }: { board: string; label: string }) {
  return (
    <Frame small label={label} className="w-36 shrink-0">
      {blocksOf(board).map((b) => (
        <span key={b.letter} className="absolute" style={placeOf(b)}>
          <BlockFace block={b} small />
        </span>
      ))}
    </Frame>
  );
}

interface Drag {
  letter: string;
  pointer: number;
  from: number;
  /** One cell's side, in pixels. */
  cell: number;
  range: [number, number];
  by: number;
  moved: boolean;
}

/** How far a pointer must travel before a press on a block is a drag rather than a tap. */
const DRAG_SLOP = 6;

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

function Play({ mode, seed, onOver }: PlayProps<SlidingBlocksResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  // The next puzzle is dealt in the pauses, so that moving to it never waits on the dealer.
  const pause = state.phase === 'countdown' || state.phase === 'feedback';
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    if (!pause) return;
    const id = window.setTimeout(() => dealNext(latest.current), 0);
    return () => window.clearTimeout(id);
  }, [pause]);

  const playing = state.phase === 'puzzle';
  const blocks = useMemo(() => blocksOf(state.board), [state.board]);
  const targets = useMemo(
    () => (state.selected ? destinations(state.board, state.selected) : []),
    [state.board, state.selected],
  );

  const select = (block: string | null) => dispatch({ type: 'select', block, now: now() });
  const slide = (block: string, by: number) => dispatch({ type: 'slide', block, by, now: now() });
  const skip = () => dispatch({ type: 'skip', now: now() });

  useGameKeys((key) => {
    const dir = KEY_DIRECTIONS[key];
    if (dir) dispatch({ type: 'nudge', dir, now: now() });
    else if (key === 'Escape') select(null);
    else if (key === 's' || key === 'S') skip();
    else if (/^[a-m]$/i.test(key) && blocks.some((b) => b.letter === key.toUpperCase()))
      select(key.toUpperCase());
    else return false;
    return true;
  });

  // Dragging a block along its line: it follows the pointer cell by cell, and the slide is made
  // when it is let go. A press that does not travel is a tap, which the click handles.
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const [preview, setPreview] = useState<{ letter: string; by: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent, b: Block) => {
    dragged.current = false;
    const range = slidingBlocksRange(state.board, b.letter);
    const box = area.current?.getBoundingClientRect();
    if (!playing || !range || !box || e.button !== 0) return;
    drag.current = {
      letter: b.letter,
      pointer: e.pointerId,
      from: b.vertical ? e.clientY : e.clientX,
      cell: box.width / SIZE,
      range,
      by: 0,
      moved: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent, b: Block) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const delta = (b.vertical ? e.clientY : e.clientX) - d.from;
    if (Math.abs(delta) > DRAG_SLOP) d.moved = true;
    if (!d.moved) return;
    const by = Math.max(d.range[0], Math.min(d.range[1], Math.round(delta / d.cell)));
    if (by !== d.by) {
      d.by = by;
      setPreview({ letter: d.letter, by });
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    setPreview(null);
    if (!d.moved) return;
    // The click that follows the release is not a tap.
    dragged.current = true;
    window.setTimeout(() => {
      dragged.current = false;
    }, 0);
    if (d.by !== 0) slide(d.letter, d.by);
    else select(d.letter);
  };
  const onPointerCancel = () => {
    drag.current = null;
    setPreview(null);
  };

  const last = state.phase === 'feedback' ? state.puzzles.at(-1) : undefined;
  const selected = blocks.find((b) => b.letter === state.selected);

  return (
    <PlayFrame
      title={slidingBlocks.title}
      clock={{ remainingMs: clockMs(state), totalMs: slidingBlocksClockMs(mode) }}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Puzzle ${state.index + 1} of ${SLIDING_BLOCKS_PUZZLES}`
      }
      score={scoreOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mx-auto mt-4 w-full max-w-[27.5rem] sm:mt-8" data-testid="sb-stage">
        <div className="flex h-6 items-center pr-6 text-sm">
          <span className="text-fg-muted">
            Moves{' '}
            <span className="font-semibold text-fg tabular" data-testid="sb-moves">
              {state.phase === 'countdown' ? 0 : state.moves.length}
            </span>
            <span className="text-fg-subtle"> · </span>
            fewest{' '}
            <span className="font-semibold text-fg tabular" data-testid="sb-fewest">
              {state.phase === 'countdown' ? '–' : state.puzzle.optimum}
            </span>
          </span>
        </div>
        <div className="mt-2">
          {state.phase === 'countdown' ? (
            <div className="pr-6">
              <Countdown digit={state.frame} className="aspect-square h-auto w-full" />
            </div>
          ) : (
            <Frame
              label="Board"
              data={{
                'data-testid': 'sb-board',
                'data-board': state.board,
                'data-selected': state.selected ?? '',
              }}
            >
              <div ref={area} className="absolute inset-0">
                {targets.map((t) => (
                  <button
                    key={t.cell}
                    type="button"
                    tabIndex={-1}
                    disabled={!playing}
                    onClick={() => state.selected && slide(state.selected, t.by)}
                    aria-label={`Slide ${state.selected} to row ${Math.floor(t.cell / SIZE) + 1}, column ${(t.cell % SIZE) + 1}`}
                    data-testid={`sb-cell-${t.cell}`}
                    className="absolute flex items-center justify-center rounded-md hover:bg-accent-soft/50"
                    style={{
                      left: pct(t.cell % SIZE),
                      top: pct(Math.floor(t.cell / SIZE)),
                      width: pct(1),
                      height: pct(1),
                    }}
                  >
                    <span aria-hidden className="size-2.5 rounded-full bg-accent/70" />
                  </button>
                ))}
                {blocks.map((b) => {
                  const by = preview?.letter === b.letter ? preview.by : 0;
                  const at = {
                    ...b,
                    [b.vertical ? 'row' : 'col']: (b.vertical ? b.row : b.col) + by,
                  };
                  const isSelected = state.selected === b.letter;
                  return (
                    <button
                      key={b.letter}
                      type="button"
                      disabled={!playing}
                      onClick={() => {
                        if (dragged.current) dragged.current = false;
                        else select(b.letter);
                      }}
                      onPointerDown={(e) => onPointerDown(e, b)}
                      onPointerMove={(e) => onPointerMove(e, b)}
                      onPointerUp={onPointerUp}
                      onPointerCancel={onPointerCancel}
                      aria-pressed={isSelected}
                      aria-label={describeBlock(b)}
                      data-testid={`sb-block-${b.letter}`}
                      data-at={b.vertical ? b.row : b.col}
                      className="absolute touch-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                      style={placeOf(at)}
                    >
                      <BlockFace block={b} selected={isSelected} />
                    </button>
                  );
                })}
              </div>
            </Frame>
          )}
        </div>
        <div
          className="mt-2 flex h-6 min-w-0 items-center justify-center truncate pr-6 text-sm"
          data-testid="sb-feedback"
        >
          {last ? (
            <Mark
              outcome={
                last.end === 'solved' ? 'right' : last.end === 'skipped' ? 'skipped' : 'wrong'
              }
            >
              {markOf(last)}
            </Mark>
          ) : state.note ? (
            <span className="text-warn-text" data-testid="sb-note">
              {state.note.text}
            </span>
          ) : selected ? (
            <span className="text-fg-muted">
              <span className="font-semibold text-fg">
                {selected.letter === KEY ? 'Key block' : selected.letter}
              </span>{' '}
              slides {selected.vertical ? 'up and down' : 'left and right'}
            </span>
          ) : null}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 pr-6">
          <p className="text-xs text-fg-subtle max-sm:hidden">
            <Kbd keys="A" aria-hidden /> to <Kbd keys="M" aria-hidden /> picks a block, arrows slide
            it
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="max-sm:mx-auto max-sm:h-11"
            disabled={!playing}
            onClick={skip}
            data-testid="sb-skip"
          >
            Skip puzzle
            <Kbd keys="S" className="max-sm:hidden" aria-hidden />
          </Button>
        </div>
      </div>
      <LiveRegion>
        {last
          ? `${markOf(last)}.`
          : state.note
            ? `${state.note.text}.`
            : selected
              ? `${describeBlock(selected)}, picked.`
              : playing
                ? `Puzzle ${state.index + 1}, ${state.moves.length} moves, ${state.puzzle.optimum} at the fewest.`
                : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Review({ mode, result }: { mode: string; result: SlidingBlocksResult }) {
  const s = summarize(result, mode);
  // A shortest solution of each, by the contract's search (no deeper than its fewest: quick).
  const solutions = useMemo(
    () =>
      result.puzzles.map((p) =>
        movesText(p.start, slidingBlocksSolution(p.start, p.optimum) ?? []),
      ),
    [result],
  );
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Score', value: s.score, note: `of ${3 * SLIDING_BLOCKS_PUZZLES}` },
            {
              label: 'Fewest moves',
              value: s.fewest,
              note: `of ${s.puzzles.length} puzzles`,
              tone: 'ok',
            },
            { label: 'Extra moves', value: s.extraMoves, note: 'over the solved' },
            {
              label: 'Planning',
              value: formatSeconds(s.avgPlanMs),
              note: 'average to first slide',
            },
          ]}
        />
      </div>
      <ReviewSection title="Each puzzle">
        <ol className="grid gap-x-6 gap-y-4 lg:grid-cols-2" data-testid="sb-puzzles">
          {s.puzzles.map((p, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's puzzles never reorder
            <li key={i} className="flex min-w-0 gap-3" data-testid="sb-puzzle">
              <BoardPicture board={p.start} label={`Puzzle ${i + 1} as it started`} />
              <div className="min-w-0 flex-1 space-y-1 text-sm">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">Puzzle {i + 1}</span>
                  <span className="text-xs text-fg-muted tabular">
                    {p.points} {p.points === 1 ? 'point' : 'points'}
                  </span>
                </p>
                <p className="text-fg-muted tabular">
                  {p.end === 'solved' ? (
                    <>
                      <span
                        className={p.extra ? 'font-medium text-fg' : 'font-medium text-ok-text'}
                      >
                        {p.moves.length} moves
                      </span>{' '}
                      for {p.optimum} at the fewest
                    </>
                  ) : (
                    <>
                      <span className="font-medium text-bad-text">
                        {p.end === 'skipped'
                          ? 'Skipped'
                          : p.end === 'out-of-time'
                            ? 'Out of time'
                            : 'Out of moves'}
                      </span>{' '}
                      after {p.moves.length} {p.moves.length === 1 ? 'move' : 'moves'}; {p.optimum}{' '}
                      at the fewest
                    </>
                  )}
                </p>
                <p className="text-xs text-fg-muted tabular">
                  {formatSeconds(p.planMs)} to the first slide, {formatSeconds(p.totalMs)} in all
                </p>
                <p className="text-xs text-fg-muted" data-testid="sb-solution">
                  <span className="text-fg-subtle">Shortest: </span>
                  <span className="text-fg">{solutions[i]?.join(' · ')}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="sb-advice">
          {s.advice.length > 0 ? (
            s.advice.map((a) => <p key={a}>{a}</p>)
          ) : (
            <p>
              Solid run. To go further, aim for the fewest moves on the deepest puzzles: before the
              first slide, trace back from the key block which block must move first.
            </p>
          )}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<SlidingBlocksResult>({
  spec: slidingBlocks,
  Play,
  Review,
  summarize(result, mode) {
    const s = summarize(result, mode);
    return `${s.solved} of ${s.puzzles.length} solved, ${s.fewest} in the fewest moves`;
  },
  rules: (mode) => [
    'Clear a path for the key block (the one with the arrow) to the exit on the right of its row. Every block slides only along its length.',
    'Tap a block, then a free cell in its line, or drag it. From the keyboard, press its letter and use the arrow keys.',
    mode === 'expert'
      ? 'Eight puzzles of nine to thirteen moves at the fewest, two minutes each.'
      : 'Eight puzzles of four to eight moves at the fewest, a minute each.',
    'A move is one block slid any distance. The fewest moves scores 3, up to two more 2, any other solve 1; a puzzle ends at three times the fewest.',
  ],
});
