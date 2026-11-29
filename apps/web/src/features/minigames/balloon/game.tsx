'use client';
/**
 * Balloon risk: the play screen and the review. The stage has a fixed size (the balloon grows
 * inside it, up to 32 pumps), the line under it says the balloon's points or what just happened,
 * and two large buttons pump and bank (Space and Enter from the keyboard).
 */
import { type BalloonResult, balloon, balloonCount, balloonExpected } from '@ipp/contracts';
import { type MouseEvent, useCallback, useEffect, useId, useReducer, useRef } from 'react';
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
  adviceOf,
  balloonLooks,
  balloonScale,
  bankedOf,
  initRun,
  type KindReview,
  kindSentence,
  oneDecimal,
  resultOf,
  reviewOf,
  runReducer,
} from './logic';

/** How a kind looks: a colour token and, so it reads in greyscale, a letter and a pattern. */
const LOOKS = [
  { letter: 'A', fill: 'fill-accent', pattern: 'none' },
  { letter: 'B', fill: 'fill-ok', pattern: 'stripes' },
  { letter: 'C', fill: 'fill-warn', pattern: 'dots' },
] as const;
type Look = (typeof LOOKS)[number];

const BALLOON_PATH =
  'M100 14 C158 14 190 62 190 110 C190 162 142 204 100 214 C58 204 10 162 10 110 C10 62 42 14 100 14 Z';

function BalloonPicture({
  pumps,
  look,
  lettered,
  state,
}: {
  pumps: number;
  look: Look;
  lettered: boolean;
  state: 'pumping' | 'burst' | 'banked';
}) {
  const id = useId().replace(/:/g, '');
  const scale = balloonScale(pumps);
  return (
    <svg
      viewBox="0 0 200 264"
      className="h-56 w-auto overflow-visible"
      aria-hidden
      data-testid="balloon-picture"
      data-pumps={pumps}
    >
      <defs>
        <pattern
          id={`${id}-stripes`}
          width="18"
          height="18"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="7" height="18" className="fill-surface" opacity="0.45" />
        </pattern>
        <pattern id={`${id}-dots`} width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="10" cy="10" r="4" className="fill-surface" opacity="0.5" />
        </pattern>
      </defs>
      <path
        d="M100 222 C 94 236, 106 246, 100 262"
        className="fill-none stroke-fg-subtle"
        strokeWidth="2"
      />
      <g
        style={{ transform: `scale(${scale})`, transformOrigin: '100px 220px' }}
        className="motion-safe:transition-transform motion-safe:duration-150"
      >
        {state === 'burst' ? (
          <g className="stroke-bad" strokeWidth="6" strokeLinecap="round">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
              const r = (a * Math.PI) / 180;
              return (
                <line
                  key={a}
                  x1={100 + Math.cos(r) * 40}
                  y1={110 + Math.sin(r) * 40}
                  x2={100 + Math.cos(r) * 80}
                  y2={110 + Math.sin(r) * 80}
                />
              );
            })}
          </g>
        ) : (
          <g opacity={state === 'banked' ? 0.4 : 1}>
            <path d={BALLOON_PATH} className={look.fill} />
            {look.pattern !== 'none' && (
              <path d={BALLOON_PATH} fill={`url(#${id}-${look.pattern})`} />
            )}
            <path d={BALLOON_PATH} className="fill-none stroke-fg/25" strokeWidth="3" />
            <path d="M93 224 L100 213 L107 224 Z" className={look.fill} />
            <ellipse cx="62" cy="64" rx="14" ry="24" className="fill-surface" opacity="0.35" />
            {lettered && (
              <>
                <circle cx="100" cy="112" r="30" className="fill-surface" />
                <text
                  x="100"
                  y="124"
                  textAnchor="middle"
                  className="fill-fg font-semibold"
                  fontSize="34"
                >
                  {look.letter}
                </text>
              </>
            )}
          </g>
        )}
      </g>
    </svg>
  );
}

function Play({ mode, seed, onOver }: PlayProps<BalloonResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));
  const looks = useRef(balloonLooks(mode, seed)).current;

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  useGameKeys((key) => {
    if (key === ' ') dispatch({ type: 'pump', now: now() });
    else if (key === 'Enter') dispatch({ type: 'bank', now: now() });
    else return false;
    return true;
  });

  const count = balloonCount(mode);
  const several = looks.length > 1;
  const kind = state.kinds[state.index] ?? 0;
  const look = LOOKS[looks[kind] ?? 0] ?? LOOKS[0];
  const pumping = state.phase === 'pumping';
  const shownState = state.phase === 'burst' || state.phase === 'banked' ? state.phase : 'pumping';
  // Pointer presses must not leave focus on a button, or Space and Enter would press it again.
  const keepFocus = (e: MouseEvent) => e.preventDefault();

  return (
    <PlayFrame
      title={balloon.title}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Balloon ${Math.min(state.index + 1, count)} of ${count}${several ? ` · kind ${look.letter}` : ''}`
      }
      progress={state.balloons.length / count}
      score={bankedOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-6 sm:mt-10">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-[17rem]" />
        ) : (
          <div className="flex h-[17rem] flex-col items-center justify-end">
            <BalloonPicture pumps={state.pumps} look={look} lettered={several} state={shownState} />
            <div className="mt-3 flex h-8 items-center justify-center" data-testid="balloon-line">
              {state.phase === 'burst' ? (
                <span data-testid="balloon-burst">
                  <Mark outcome="wrong">Burst: {state.pumps} points lost</Mark>
                </span>
              ) : state.phase === 'banked' ? (
                <span data-testid="balloon-banked">
                  <Mark outcome="right">+{state.pumps} banked</Mark>
                </span>
              ) : (
                <p className="text-sm text-fg-muted">
                  <span
                    className="text-2xl font-semibold text-fg tabular"
                    data-testid="balloon-points"
                  >
                    {state.pumps}
                  </span>{' '}
                  {state.pumps === 1 ? 'point' : 'points'} in this balloon
                </p>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-3">
        <ChoiceButton
          keys="Space"
          className="h-16 text-lg"
          disabled={!pumping}
          onMouseDown={keepFocus}
          onClick={() => dispatch({ type: 'pump', now: now() })}
          data-testid="balloon-pump"
        >
          Pump
        </ChoiceButton>
        <ChoiceButton
          keys="Enter"
          className="h-16 text-lg"
          disabled={!pumping || state.pumps < 1}
          onMouseDown={keepFocus}
          onClick={() => dispatch({ type: 'bank', now: now() })}
          data-testid="balloon-bank"
        >
          Bank
        </ChoiceButton>
      </div>
      <LiveRegion>
        {state.phase === 'burst'
          ? `Burst: ${state.pumps} points lost.`
          : state.phase === 'banked'
            ? `${state.pumps} points banked.`
            : pumping
              ? state.pumps === 0
                ? `Balloon ${state.index + 1} of ${count}${several ? `, kind ${look.letter}` : ''}.`
                : `${state.pumps} points.`
              : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

/** Expected points a balloon against the stopping point, with the best plan and the player's. */
function ExpectedChart({ k }: { k: KindReview }) {
  const W = 320;
  const H = 150;
  const L = 34;
  const R = 12;
  const T = 22;
  const B = 26;
  const top = k.bestExpected * 1.15;
  const x = (v: number) => L + (v / k.n) * (W - L - R);
  const y = (v: number) => H - B - (v / top) * (H - T - B);
  const steps = 64;
  const curve = Array.from({ length: steps + 1 }, (_, i) => {
    const v = (i / steps) * k.n;
    return `${i ? 'L' : 'M'}${x(v).toFixed(1)} ${y(balloonExpected(k.n, v)).toFixed(1)}`;
  }).join(' ');
  const avg = k.average;
  const avgY = avg === null ? null : y(balloonExpected(k.n, avg));
  const label = 'fill-fg-muted';
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mt-3 w-full max-w-sm"
      role="img"
      aria-label={`Expected points a balloon against the stopping point, from 0 to ${k.n}: highest, ${oneDecimal(k.bestExpected)}, at ${k.best}${avg === null ? '' : `; your average, ${oneDecimal(avg)}, earns ${oneDecimal(k.averageExpected ?? 0)}`}.`}
      data-testid="balloon-chart"
    >
      <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} className="stroke-border-strong" />
      <line
        x1={L}
        x2={W - R}
        y1={y(k.bestExpected)}
        y2={y(k.bestExpected)}
        className="stroke-border"
        strokeDasharray="3 4"
      />
      <g fontSize="11" className={label}>
        <text x={L - 6} y={y(0) + 4} textAnchor="end">
          0
        </text>
        <text x={L - 6} y={y(k.bestExpected) + 4} textAnchor="end">
          {oneDecimal(k.bestExpected)}
        </text>
        {[0, k.best, k.n].map((v) => (
          <text key={v} x={x(v)} y={H - 8} textAnchor="middle">
            {v}
          </text>
        ))}
      </g>
      <path d={curve} className="fill-none stroke-accent" strokeWidth="2" />
      {avg !== null && avgY !== null && (
        <g>
          <line
            x1={x(avg)}
            x2={x(avg)}
            y1={y(0)}
            y2={avgY}
            className="stroke-fg-muted"
            strokeDasharray="2 3"
          />
          <circle cx={x(avg)} cy={avgY} r="5" className="fill-fg stroke-surface" strokeWidth="2">
            <title>
              You: about {oneDecimal(avg)} pumps, {oneDecimal(k.averageExpected ?? 0)} points
            </title>
          </circle>
          <text
            x={x(avg) + (avg < k.best ? -8 : 8)}
            y={avgY + 4}
            textAnchor={avg < k.best ? 'end' : 'start'}
            fontSize="11"
            className="fill-fg"
          >
            you
          </text>
        </g>
      )}
      <circle
        cx={x(k.best)}
        cy={y(k.bestExpected)}
        r="5"
        className="fill-accent stroke-surface"
        strokeWidth="2"
      >
        <title>
          Best: stop at {k.best}, {oneDecimal(k.bestExpected)} points
        </title>
      </circle>
      <text
        x={x(k.best)}
        y={y(k.bestExpected) - 10}
        textAnchor="middle"
        fontSize="11"
        className="fill-fg"
      >
        best
      </text>
    </svg>
  );
}

function KindSection({ k, several }: { k: KindReview; several: boolean }) {
  return (
    <ReviewSection title={several ? `Balloons that burst by ${k.n} pumps` : 'Your stopping point'}>
      <div data-testid={`balloon-kind-${k.n}`}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
          {[
            ['Range', `1 to ${k.n}`],
            ['Best stop', `${k.best} pumps`],
            ['Expected at best', `${oneDecimal(k.bestExpected)} a balloon`],
            ['Your average', k.average === null ? '–' : `${oneDecimal(k.average)} pumps`],
          ].map(([term, value]) => (
            <div key={term}>
              <dt className="text-xs text-fg-muted">{term}</dt>
              <dd className="font-medium tabular">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-fg-muted" data-testid="balloon-kind-sentence">
          {kindSentence(k)} Of these {k.balloons} {k.balloons === 1 ? 'balloon' : 'balloons'},{' '}
          {k.burst === 0 ? 'none' : k.burst} burst.
        </p>
        <ExpectedChart k={k} />
        <p className="mt-1 text-xs text-fg-subtle">
          Expected points a balloon (up) against where you stop (across).
        </p>
      </div>
    </ReviewSection>
  );
}

function Review({ mode, result }: { mode: string; result: BalloonResult }) {
  const rv = reviewOf(result, mode);
  const several = mode === 'colours';
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Points banked', value: rv.points },
            { label: 'Burst', value: `${rv.burst} of ${rv.balloons}`, tone: 'bad' },
            {
              label: 'Adjusted average',
              value: rv.average === null ? '–' : oneDecimal(rv.average),
              note: 'pumps on banked balloons',
            },
            {
              label: 'Of the best plan',
              value: `${Math.round(rv.share * 100)}%`,
              note: `${oneDecimal(rv.bestExpected)} expected`,
            },
          ]}
        />
      </div>
      {rv.kinds.map((k) => (
        <KindSection key={k.kind} k={k} several={several} />
      ))}
      <ReviewSection title="What to take from it">
        <div className="space-y-2 text-fg-muted" data-testid="balloon-advice">
          {adviceOf(rv, mode).map((p) => (
            <p key={p} className={cn(p.includes('noisy') && 'text-fg-subtle')}>
              {p}
            </p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<BalloonResult>({
  spec: balloon,
  Play,
  Review,
  summarize(result, mode) {
    const rv = reviewOf(result, mode);
    return `${rv.points} points · ${rv.burst} of ${rv.balloons} burst${rv.average === null ? '' : ` · banked at ${oneDecimal(rv.average)} on average`}`;
  },
  rules: (mode) => [
    'Each pump adds a point to the balloon. Bank it and the points are yours; pump once too often and it bursts, and that balloon’s points are gone.',
    mode === 'colours'
      ? 'Each balloon has a hidden burst point, any number of pumps from 1 up to its kind’s limit, all equally likely; the pump that reaches it bursts it. There are three kinds, eight of each, told apart by colour and letter, and each kind has its own limit to learn.'
      : 'Each balloon has a hidden burst point, any number of pumps from 1 up to a limit, all equally likely; the pump that reaches it bursts it. Every balloon follows the same hidden rule.',
    `Pump with Space, bank with Enter. ${balloonCount(mode)} balloons, no clock.`,
    'Your score is the points you bank.',
  ],
});
