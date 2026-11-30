'use client';
/**
 * Rotation: the play screen and the review. The stage has a fixed size (the countdown, the two
 * square panels of a pair, empty in the blank between pairs), with the mark of the last answer
 * in a reserved line under it and the two answer buttons below, so nothing moves from pair to
 * pair. Figures are drawn in SVG as grid cells under one transform per side (`figureTransform`);
 * a net's cells and the drawn cube's faces carry marks that look the same whichever way up a
 * face is, drawn in the face's own square under its matrix (`cubeFaces`), so a cube's faces
 * show them in perspective.
 */
import {
  ROTATION_MARKS,
  ROTATION_SHOWN_MISSES,
  type RotationCell,
  type RotationKind,
  type RotationResult,
  rotation,
  rotationClockMs,
  rotationIsCubes,
} from '@ipp/contracts';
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
import {
  accuracyPct,
  advice,
  answeredSame,
  BOX,
  cubeFaces,
  currentPair,
  explain,
  type FigurePair,
  figureTransform,
  initRun,
  netPlacement,
  pairKey,
  placement,
  type RotationPair,
  resultOf,
  runReducer,
  runScore,
  seconds,
  sideOf,
  summarize,
  type Tally,
} from './logic';

// ---------------------------------------------------------------- drawing

/** A mark in its face's unit square. Strokes keep their width under the face's matrix. */
function Glyph({ mark, stroke }: { mark: number; stroke: number }) {
  const line = {
    className: 'fill-none stroke-fg',
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    vectorEffect: 'non-scaling-stroke' as const,
  };
  switch (ROTATION_MARKS[mark]) {
    case 'disc':
      return <circle cx={0.5} cy={0.5} r={0.23} className="fill-fg" />;
    case 'ring':
      return <circle cx={0.5} cy={0.5} r={0.24} {...line} />;
    case 'plus':
      return <path d="M.5 .2V.8M.2 .5H.8" {...line} />;
    case 'square':
      return <rect x={0.29} y={0.29} width={0.42} height={0.42} className="fill-fg" />;
    case 'frame':
      return <rect x={0.28} y={0.28} width={0.44} height={0.44} {...line} />;
    case 'dots':
      return (
        <g className="fill-fg">
          {[0.3, 0.7].flatMap((x) =>
            [0.3, 0.7].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={0.085} />),
          )}
        </g>
      );
    default:
      return null;
  }
}

function Figure({ pair, side }: { pair: FigurePair; side: 'left' | 'right' }) {
  const pl = placement(pair.cells);
  const { angle, flip } = sideOf(pair, side);
  return (
    <g transform={figureTransform(pl, angle, flip)}>
      {pair.cells.map(([x, y]) => (
        <rect
          key={`${x},${y}`}
          x={x}
          y={y}
          width={1}
          height={1}
          className="fill-accent stroke-surface-2"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
}

function Net({ net, stroke }: { net: readonly RotationCell[]; stroke: number }) {
  const { cell, x0, y0 } = netPlacement(net);
  return (
    <>
      {net.map(([x, y], mark) => (
        <g
          // biome-ignore lint/suspicious/noArrayIndexKey: a net's marks are its cells' order
          key={mark}
          transform={`translate(${x0 + x * cell} ${y0 + y * cell}) scale(${cell})`}
        >
          <rect
            width={1}
            height={1}
            className="fill-surface stroke-border-strong"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
          <Glyph mark={mark} stroke={stroke} />
        </g>
      ))}
    </>
  );
}

/** Light from above: the top face lightest, the right one darkest. */
const FACE_FILL = { top: 'fill-surface', left: 'fill-surface-3', right: 'fill-border' } as const;

function Cube({ view, stroke }: { view: readonly number[]; stroke: number }) {
  return (
    <>
      {cubeFaces(42).map((f, i) => (
        <g key={f.side} transform={f.matrix}>
          <rect
            width={1}
            height={1}
            className={cn(FACE_FILL[f.side], 'stroke-border-strong')}
            strokeWidth={1.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <Glyph mark={view[i] as number} stroke={stroke} />
        </g>
      ))}
    </>
  );
}

/** One side of a pair in its square panel; empty when there is no pair (the blank). */
function Panel({
  pair,
  side,
  stroke,
  className,
  testId,
}: {
  pair: RotationPair | null;
  side: 'left' | 'right';
  stroke: number;
  className?: string;
  testId?: string;
}) {
  const label = !pair
    ? undefined
    : pair.type === 'figure'
      ? side === 'left'
        ? 'The first figure'
        : 'The second figure'
      : side === 'left'
        ? 'The unfolded cube'
        : 'The drawn cube';
  return (
    <div
      className={cn('aspect-square rounded-lg border border-border bg-surface-2', className)}
      data-testid={testId}
    >
      {pair && (
        <svg
          viewBox={`0 0 ${BOX} ${BOX}`}
          className="size-full"
          role="img"
          aria-label={label}
          data-testid={testId ? `${testId}-svg` : undefined}
        >
          {pair.type === 'figure' ? (
            <Figure pair={pair} side={side} />
          ) : side === 'left' ? (
            <Net net={pair.net} stroke={stroke} />
          ) : (
            <Cube view={pair.view} stroke={stroke} />
          )}
        </svg>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the run

const WRONG_TEXT: Record<RotationKind, string> = {
  same: 'it was only turned',
  mirror: 'it was a mirror image',
  reversed: 'the corner goes the other way',
  opposite: 'opposite faces were shown',
};
const CUBE_SAME_TEXT = 'it can be that cube';

const answerWords = (mode: string) =>
  rotationIsCubes(mode)
    ? { yes: 'Yes', no: 'No', yesKey: 'Y', noKey: 'N' }
    : { yes: 'Same', no: 'Mirror', yesKey: 'S', noKey: 'M' };

function Play({ mode, seed, onOver }: PlayProps<RotationResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const words = answerWords(mode);
  const answer = (same: boolean) => dispatch({ type: 'answer', same, now: now() });
  useGameKeys((key) => {
    const k = key.toUpperCase();
    if (key === 'ArrowLeft' || k === words.yesKey) answer(true);
    else if (key === 'ArrowRight' || k === words.noKey) answer(false);
    else return false;
    return true;
  });

  const pair = currentPair(state);
  const last = state.trials.at(-1);
  const counting = state.phase === 'countdown';
  const cubes = rotationIsCubes(mode);

  return (
    <PlayFrame
      title={rotation.title}
      clock={{ remainingMs: state.secondsLeft * 1000, totalMs: rotationClockMs(mode) }}
      status={counting ? undefined : `Pair ${state.index + 1}`}
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-6 flex min-h-10 items-center justify-center text-center sm:mt-8">
        <p className="text-sm text-fg-muted">
          {cubes
            ? 'Can the net on the left fold into the cube on the right?'
            : 'Is the right figure the left one turned, or its mirror image?'}
        </p>
      </div>
      <div
        className="mt-2 h-[10.5rem] sm:h-64"
        data-testid="rot-stage"
        data-phase={state.phase}
        data-pair={pair ? state.index : undefined}
        data-key={pair ? pairKey(pair) : undefined}
      >
        {counting ? (
          <Countdown digit={state.frame} className="h-full" />
        ) : (
          <div className="flex h-full justify-center gap-3 sm:gap-8">
            <Panel pair={pair} side="left" stroke={3} className="h-full" testId="rot-left" />
            <Panel pair={pair} side="right" stroke={3.5} className="h-full" testId="rot-right" />
          </div>
        )}
      </div>
      <div className="mt-3 flex h-7 items-center justify-center" data-testid="rot-mark">
        {last && (
          <Mark outcome={last.outcome}>
            {last.outcome === 'right'
              ? 'Right'
              : `Wrong: ${cubes && last.kind === 'same' ? CUBE_SAME_TEXT : WRONG_TEXT[last.kind]}`}
            <span className="text-fg-subtle tabular"> · {seconds(last.ms)}</span>
          </Mark>
        )}
      </div>
      <div className="mx-auto mt-3 grid max-w-md grid-cols-2 gap-3">
        <ChoiceButton
          keys={words.yesKey}
          className="min-h-16 text-lg"
          onClick={() => answer(true)}
          data-testid="rot-yes"
        >
          {words.yes}
        </ChoiceButton>
        <ChoiceButton
          keys={words.noKey}
          className="min-h-16 text-lg"
          onClick={() => answer(false)}
          data-testid="rot-no"
        >
          {words.no}
        </ChoiceButton>
      </div>
      <LiveRegion>
        {last ? `${last.outcome === 'right' ? 'Right' : 'Wrong'}. ` : ''}
        {pair ? `Pair ${state.index + 1}.` : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

// ---------------------------------------------------------------- the review

const ms = (v: number | null) => (v === null ? '–' : seconds(v));
const pct = (t: Tally) => {
  const p = accuracyPct(t);
  return p === null ? '–' : `${p}%`;
};

const KIND_LABEL: Record<RotationKind, string> = {
  same: 'Same',
  mirror: 'Mirror',
  reversed: 'Corner reversed',
  opposite: 'Opposite faces',
};

function TallyRow({ label, t }: { label: string; t: Tally }) {
  return (
    <tr className="tabular">
      <th scope="row" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap text-fg-muted">
        {label}
      </th>
      <td className="py-1.5 pr-3 text-right">{t.total}</td>
      <td className="py-1.5 pr-3 text-right">{pct(t)}</td>
      <td className="py-1.5 text-right">{ms(t.meanMs)}</td>
    </tr>
  );
}

function TallyTable({
  rows,
  testId,
  first,
}: {
  rows: { label: string; t: Tally }[];
  testId: string;
  first: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" data-testid={testId}>
        <thead className="text-xs text-fg-muted">
          <tr>
            <th className="pb-1 text-left font-normal">{first}</th>
            <th className="pr-3 pb-1 text-right font-normal">Pairs</th>
            <th className="pr-3 pb-1 text-right font-normal">Right</th>
            <th className="pb-1 text-right font-normal whitespace-nowrap">Mean time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <TallyRow key={r.label} label={r.label} t={r.t} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Missed({ pair, said, mode }: { pair: RotationPair; said: boolean; mode: string }) {
  const words = answerWords(mode);
  return (
    <li className="flex flex-col gap-2" data-testid="rot-miss">
      <div className="flex gap-2">
        <Panel pair={pair} side="left" stroke={2} className="w-36 sm:w-40" />
        <Panel pair={pair} side="right" stroke={2.5} className="w-36 sm:w-40" />
      </div>
      <p className="text-sm">
        {explain(pair)}{' '}
        <span className="text-fg-muted">You said {said ? words.yes : words.no}.</span>
      </p>
    </li>
  );
}

function Review({ mode, result }: { mode: string; result: RotationResult }) {
  const s = summarize(result, mode);
  const tips = advice(s, mode);
  const cubes = rotationIsCubes(mode);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            {
              label: 'Accuracy',
              value: pct(s.all),
              note: `${s.all.right} of ${s.all.total} right`,
            },
            { label: 'Mean time', value: ms(s.all.meanMs), note: 'right answers' },
            {
              label: cubes ? 'Possible cubes' : 'Same pairs',
              value: pct(s.yes),
              note: `${s.yes.right} of ${s.yes.total} right`,
            },
            {
              label: cubes ? 'Impossible cubes' : 'Mirror pairs',
              value: pct(s.no),
              note: `${s.no.right} of ${s.no.total} right`,
            },
          ]}
        />
      </div>
      {cubes ? (
        <ReviewSection title="By kind of cube">
          <TallyTable
            testId="rot-kinds"
            first="Cube"
            rows={s.kinds.map((k) => ({
              label:
                k.kind === 'same'
                  ? 'Possible'
                  : k.kind === 'reversed'
                    ? 'Corner reversed'
                    : 'Opposite faces',
              t: k.tally,
            }))}
          />
        </ReviewSection>
      ) : (
        <ReviewSection title="By turn, the short way round">
          <TallyTable
            testId="rot-turns"
            first="Turn"
            rows={s.turns.map((x) => ({ label: `${x.turn}°`, t: x.tally }))}
          />
          <p className="mt-2 text-xs text-fg-muted">
            {KIND_LABEL.same} and {KIND_LABEL.mirror.toLowerCase()} pairs together. Most people take
            longer the further a figure is turned.
          </p>
        </ReviewSection>
      )}
      {s.misses.length > 0 && (
        <ReviewSection title="Your misses">
          <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2" data-testid="rot-misses">
            {s.misses.map(({ trial, pair }, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the misses of a finished run never reorder
              <Missed key={i} pair={pair} said={answeredSame(trial)} mode={mode} />
            ))}
          </ul>
          {s.wrong > s.misses.length && (
            <p className="mt-3 text-xs text-fg-muted">
              The first {ROTATION_SHOWN_MISSES} of your {s.wrong} misses.
            </p>
          )}
        </ReviewSection>
      )}
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="rot-advice">
          {tips.map((tip) => (
            <p key={tip}>{tip}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<RotationResult>({
  spec: rotation,
  Play,
  Review,
  summarize(result, mode) {
    const s = summarize(result, mode);
    const parts = [`${s.all.total} pairs`, `${pct(s.all)} right`];
    if (s.all.meanMs !== null) parts.push(`${seconds(s.all.meanMs)} a pair`);
    return parts.join(' · ');
  },
  rules(mode) {
    const clock = `${rotationClockMs(mode) / 1000} seconds`;
    const score = `You have ${clock}. A right answer scores 1 and a wrong one costs 1, so guessing gains nothing.`;
    if (rotationIsCubes(mode))
      return [
        'An unfolded cube (a net) appears with a drawn cube beside it. Each face has a different mark, and a mark looks the same whichever way up its face is.',
        'Answer Yes (Y or the left arrow) if the net folds into a cube that can look like the drawing, No (N or the right arrow) if it cannot.',
        'It cannot when two faces shown are opposite in the net, or when the three go round their corner the other way.',
        score,
      ];
    return [
      mode === 'free'
        ? 'Two figures appear side by side, both tilted. The right one is the left one turned by a multiple of 30°, or its mirror image turned.'
        : 'Two figures appear side by side. The right one is the left one turned a quarter, half or three-quarter turn, or its mirror image turned.',
      'Answer Same (S or the left arrow) if it is only turned, Mirror (M or the right arrow) if it is flipped over.',
      'No figure looks the same flipped, so one answer is always right.',
      score,
    ];
  },
});
