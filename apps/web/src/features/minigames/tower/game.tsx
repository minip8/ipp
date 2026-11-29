'use client';
/**
 * Tower planning: the play screen and the review. The target sits above your pegs, smaller; the
 * pegs are large buttons (tap one to lift its top disc, another to drop it, the same to put it
 * back; keys 1, 2, 3 do the same). The stage has a fixed height for the mode, and the line under
 * the target holds the moves, a refused drop's note or the mark, so nothing moves as the run goes.
 */
import {
  TOWER_CLOCK_MS,
  TOWER_PUZZLES,
  type TowerArrangement,
  type TowerResult,
  tower,
} from '@ipp/contracts';
import { useCallback, useEffect, useReducer, useRef } from 'react';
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
  capacities,
  clockMs,
  formatSeconds,
  initRun,
  markOf,
  resultOf,
  runReducer,
  scoreOf,
  summarize,
} from './logic';

/** Each disc's colour, with its letter on it so it reads without colour. */
const DISC_TONE: Record<string, string> = {
  A: 'bg-accent text-accent-fg',
  B: 'bg-ok text-accent-fg',
  C: 'bg-warn text-fg dark:text-bg',
  D: 'bg-bad text-accent-fg',
};

function Disc({ letter, small }: { letter: string; small?: boolean }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center font-semibold shadow-sm',
        small ? 'h-6 w-12 rounded text-xs sm:w-14' : 'h-11 w-[5.5rem] rounded-md text-base sm:w-28',
        DISC_TONE[letter],
      )}
      data-disc={letter}
    >
      {letter}
    </span>
  );
}

/** One peg's rod and discs (bottom up), drawn to its capacity inside a column of `tallest`. */
function Rod({
  discs,
  capacity,
  tallest,
  small,
}: {
  discs: string;
  capacity: number;
  tallest: number;
  small?: boolean;
}) {
  // A disc and its gap: h-6 + 2px, or h-11 + 4px.
  const unit = small ? 26 : 48;
  return (
    <span
      className="relative flex w-full flex-col items-center justify-end"
      style={{ height: tallest * unit + (small ? 2 : 4) }}
    >
      <span
        aria-hidden
        className="absolute bottom-0 w-1.5 rounded-t-full bg-border-strong"
        style={{ height: capacity * unit + (small ? 2 : 4) }}
      />
      <span
        className={cn('relative flex flex-col-reverse items-center', small ? 'gap-0.5' : 'gap-1')}
      >
        {[...discs].map((d) => (
          <Disc key={d} letter={d} small={small} />
        ))}
      </span>
    </span>
  );
}

const describePeg = (discs: string) =>
  discs ? `${[...discs].join(', ')}, ${discs.at(-1)} on top` : 'empty';

function Target({ target, mode }: { target: TowerArrangement; mode: string }) {
  const caps = capacities(mode);
  const tallest = Math.max(...caps);
  return (
    <figure
      className="mx-auto w-full max-w-xs rounded-lg border border-border bg-surface-2 px-3 pt-2 pb-2"
      data-testid="tower-target"
      data-arrangement={target.join('|')}
    >
      <figcaption className="text-xs text-fg-muted">Target</figcaption>
      <div
        className="mt-1 grid grid-cols-3 gap-2"
        role="img"
        aria-label={`Target: ${target.map((p, i) => `peg ${i + 1} ${describePeg(p)}`).join('; ')}`}
      >
        {target.map((discs, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: the three pegs never reorder
            key={i}
            className="flex flex-col items-center"
          >
            <Rod discs={discs} capacity={caps[i] ?? 0} tallest={tallest} small />
            <span aria-hidden className="h-1 w-full rounded-full bg-border-strong" />
          </div>
        ))}
      </div>
    </figure>
  );
}

function Play({ mode, seed, onOver }: PlayProps<TowerResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const tap = (peg: number) => dispatch({ type: 'peg', peg, now: now() });
  const skip = () => dispatch({ type: 'skip', now: now() });
  useGameKeys((key) => {
    if (key === '1' || key === '2' || key === '3') tap(Number(key) - 1);
    else if (key === 's' || key === 'S') skip();
    else return false;
    return true;
  });

  const caps = capacities(mode);
  const tallest = Math.max(...caps);
  const playing = state.phase === 'puzzle';
  const last = state.phase === 'feedback' ? state.puzzles.at(-1) : undefined;
  const held = state.held;
  const heldDisc = held === null ? null : (state.pegs[held]?.at(-1) ?? null);

  return (
    <PlayFrame
      title={tower.title}
      clock={{ remainingMs: clockMs(state), totalMs: TOWER_CLOCK_MS }}
      status={
        state.phase === 'countdown' ? undefined : `Puzzle ${state.index + 1} of ${TOWER_PUZZLES}`
      }
      score={scoreOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div
        className={cn('mt-4 sm:mt-8', tallest === 4 ? 'h-[31rem]' : 'h-[26.5rem]')}
        data-testid="tower-stage"
      >
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-full" />
        ) : (
          <>
            <Target target={state.puzzle.target} mode={mode} />
            <div className="mt-3 flex h-6 items-center justify-between gap-3 text-sm">
              <span className="text-fg-muted">
                Moves{' '}
                <span className="font-semibold text-fg tabular" data-testid="tower-moves">
                  {state.moves.length}
                </span>
              </span>
              <span className="min-w-0" data-testid="tower-feedback">
                {last ? (
                  <Mark
                    outcome={
                      last.end === 'solved' ? 'right' : last.end === 'skipped' ? 'skipped' : 'wrong'
                    }
                  >
                    {markOf(last)}
                  </Mark>
                ) : state.note ? (
                  <span className="text-warn-text" data-testid="tower-note">
                    {state.note.text}
                  </span>
                ) : heldDisc ? (
                  <span className="text-fg-muted">
                    Holding <span className="font-semibold text-fg">{heldDisc}</span>
                  </span>
                ) : null}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-4">
              {state.pegs.map((discs, i) => {
                const lifted = held === i;
                const resting = lifted ? discs.slice(0, -1) : discs;
                return (
                  <button
                    // biome-ignore lint/suspicious/noArrayIndexKey: the three pegs never reorder
                    key={i}
                    type="button"
                    disabled={!playing}
                    onClick={() => tap(i)}
                    aria-pressed={lifted}
                    aria-label={`Peg ${i + 1}, holds ${caps[i]}: ${describePeg(discs)}${lifted ? ', top disc lifted' : ''}`}
                    data-testid={`tower-peg-${i}`}
                    data-discs={discs}
                    className={cn(
                      'touch-hit flex flex-col items-center rounded-lg border px-1 pt-2 pb-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                      lifted
                        ? 'border-accent/60 bg-accent-soft/40'
                        : 'border-border bg-surface hover:bg-surface-2',
                    )}
                  >
                    <span className="flex h-11 items-center justify-center">
                      {lifted && heldDisc && <Disc letter={heldDisc} />}
                    </span>
                    <span className="mt-1 w-full">
                      <Rod discs={resting} capacity={caps[i] ?? 0} tallest={tallest} />
                    </span>
                    <span aria-hidden className="h-1.5 w-full rounded-full bg-border-strong" />
                    <span className="mt-1.5 flex h-5 items-center gap-1.5 text-xs text-fg-muted">
                      <Kbd keys={String(i + 1)} className="max-sm:hidden" aria-hidden />
                      <span className="tabular">holds {caps[i]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                className="max-sm:h-11"
                disabled={!playing}
                onClick={skip}
                data-testid="tower-skip"
              >
                Skip puzzle
                <Kbd keys="S" className="max-sm:hidden" aria-hidden />
              </Button>
            </div>
          </>
        )}
      </div>
      <LiveRegion>
        {last
          ? `${markOf(last)}.`
          : state.note
            ? `${state.note.text}.`
            : heldDisc
              ? `Holding ${heldDisc}.`
              : playing
                ? `Puzzle ${state.index + 1}, ${state.moves.length} moves.`
                : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Review({ mode, result }: { mode: string; result: TowerResult }) {
  const s = summarize(result, mode);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Score', value: s.score, note: `of ${3 * TOWER_PUZZLES}` },
            {
              label: 'Fewest moves',
              value: s.fewest,
              note: `of ${s.puzzles.length} puzzles`,
              tone: 'ok',
            },
            { label: 'Extra moves', value: s.extraMoves, note: 'over the solved' },
            { label: 'Planning', value: formatSeconds(s.avgPlanMs), note: 'average to first move' },
          ]}
        />
      </div>
      <ReviewSection title="Each puzzle">
        <table className="w-full text-left tabular" data-testid="tower-puzzles">
          <thead className="text-xs text-fg-muted">
            <tr>
              <th className="py-1 pr-2 font-normal">Puzzle</th>
              <th className="py-1 pr-2 font-normal">Fewest</th>
              <th className="py-1 pr-2 font-normal">Yours</th>
              <th className="py-1 pr-2 font-normal">Planning</th>
              <th className="py-1 text-right font-normal">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {s.puzzles.map((p, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's puzzles never reorder
              <tr key={i}>
                <td className="py-1.5 pr-2 text-fg-muted">{i + 1}</td>
                <td className="py-1.5 pr-2">{p.optimum}</td>
                <td className="py-1.5 pr-2">
                  {p.end === 'solved' ? (
                    <span className={p.extra ? 'text-fg' : 'text-ok-text'}>{p.moves.length}</span>
                  ) : (
                    <span className="text-bad-text">
                      {p.end === 'skipped'
                        ? 'Skipped'
                        : p.end === 'out-of-time'
                          ? 'Out of time'
                          : 'Out of moves'}
                    </span>
                  )}
                </td>
                <td className="py-1.5 pr-2">{formatSeconds(p.planMs)}</td>
                <td className="py-1.5 text-right font-medium">{p.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="tower-advice">
          {s.advice.length > 0 ? (
            s.advice.map((a) => <p key={a}>{a}</p>)
          ) : (
            <p>
              Solid run. To go further, aim for the fewest moves on the deepest puzzles: picture the
              target's bottom discs first and what must move out of their way.
            </p>
          )}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<TowerResult>({
  spec: tower,
  Play,
  Review,
  summarize(result, mode) {
    const s = summarize(result, mode);
    return `${s.solved} of ${s.puzzles.length} solved, ${s.fewest} in the fewest moves`;
  },
  rules: (mode) => [
    'Make your pegs match the target by moving one top disc at a time onto a peg with room. Tap a peg (or press 1, 2, 3) to lift its top disc, then tap where it goes.',
    mode === 'tall'
      ? 'Every peg holds four discs, so nothing blocks a drop: the puzzles are deeper instead, up to eight moves.'
      : 'A full peg takes no more discs, and the short pegs fill fast: plan where each disc waits.',
    'Ten puzzles, each with a minute and at most three times the fewest moves. Every move counts: there is no undo.',
    'The fewest moves scores 3, up to two more scores 2, any other solve 1. Plan before you move.',
  ],
});
