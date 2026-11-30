'use client';
/**
 * Intercept: the play screen and the review. The field is one SVG of a fixed shape that scales
 * with the page (the countdown takes the same box), with the line for the mark under it and one
 * large Fire button below, so nothing moves from ball to ball. While a ball waits or moves the
 * drawing is redrawn every animation frame from the pure `sceneAt`, at the same `now` the
 * reducer is handed: what is drawn is what is scored. Once a ball is settled the scene stands
 * still for a moment, the ball shown where it was (through the cover too) when the shot landed.
 */
import {
  INTERCEPT_FULL_MS,
  INTERCEPT_TRIALS,
  INTERCEPT_ZERO_MS,
  type InterceptResult,
  intercept,
  interceptCredit,
  interceptErrorMs,
} from '@ipp/contracts';
import { CrosshairIcon } from 'lucide-react';
import { type MouseEvent, useCallback, useEffect, useReducer, useRef, useState } from 'react';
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
  BALL_R,
  ballStartOf,
  COVER_LABELS,
  coverSpan,
  currentBall,
  errorText,
  FIELD_H,
  FIELD_W,
  type InterceptBall,
  type InterceptReview,
  type InterceptTally,
  initRun,
  LAUNCHER_Y,
  outcomeOf,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
  type Scene,
  SHOT_R,
  SPEED_LABELS,
  sceneAt,
  TYPICAL,
} from './logic';

/** The cover's band above and below the track. */
const COVER_HALF = BALL_R + 8;

function Field({
  ball,
  scene,
  errorMs,
}: {
  ball: InterceptBall;
  scene: Scene;
  errorMs: number | null;
}) {
  const start = ballStartOf(ball);
  const end = ball.dir === 1 ? FIELD_W - 6 : 6;
  const span = coverSpan(ball);
  // The launcher's barrel points along the shot's line.
  const dx = ball.cx - ball.lx;
  const dy = ball.cy - LAUNCHER_Y;
  const len = Math.hypot(dx, dy);
  const barrel = { x: ball.lx + (dx / len) * 22, y: LAUNCHER_Y + (dy / len) * 22 };
  const good = scene.frozen && outcomeOf(errorMs) === 'right';
  const onTop = scene.frozen && !scene.hidden;
  const ballDot = (
    <circle
      cx={scene.ball.x}
      cy={scene.ball.y}
      r={BALL_R}
      className="fill-accent"
      data-testid="intercept-ball"
    />
  );
  // The gap at the meeting: from the crossing to where the ball was, along the track.
  const gap = scene.frozen && Math.abs(scene.ball.x - ball.cx) > 1 ? scene.ball.x : null;
  return (
    <svg
      viewBox={`0 0 ${FIELD_W} ${FIELD_H}`}
      className="block h-auto w-full"
      role="img"
      aria-label={`A ball runs ${ball.dir === 1 ? 'right' : 'left'} towards the crossing; the launcher is below.`}
    >
      <rect
        x="1"
        y="1"
        width={FIELD_W - 2}
        height={FIELD_H - 2}
        rx="10"
        className="fill-surface-2 stroke-border"
        strokeWidth="2"
      />
      {/* The track, from the ball's start on past the crossing. */}
      <line
        x1={start.x}
        x2={end}
        y1={ball.cy}
        y2={ball.cy}
        className="stroke-border-strong"
        strokeWidth="2"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <line
        x1={start.x}
        x2={start.x}
        y1={ball.cy - BALL_R - 6}
        y2={ball.cy + BALL_R + 6}
        className="stroke-fg-subtle"
        strokeWidth="2"
      />
      {/* The shot's line, from the launcher to the crossing. */}
      <line
        x1={ball.lx}
        y1={LAUNCHER_Y}
        x2={ball.cx}
        y2={ball.cy}
        className="stroke-border-strong"
        strokeWidth="2"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      {/* Under the cover while it moves; over it, once settled, unless it was hidden then. */}
      {!onTop && ballDot}
      {span && (
        <rect
          data-testid="intercept-cover"
          x={span[0]}
          width={span[1] - span[0]}
          y={ball.cy - COVER_HALF}
          height={COVER_HALF * 2}
          rx="5"
          className="fill-surface-3 stroke-border-strong"
          strokeWidth="2"
        />
      )}
      {onTop && ballDot}
      {/* The ball behind the cover, shown only once it was settled. */}
      {scene.frozen && scene.hidden && (
        <circle
          cx={scene.ball.x}
          cy={scene.ball.y}
          r={BALL_R}
          className="fill-none stroke-accent"
          strokeWidth="3"
          strokeDasharray="4 3"
          data-testid="intercept-revealed"
        />
      )}
      {gap !== null && (
        <line
          x1={ball.cx}
          x2={gap}
          y1={ball.cy + COVER_HALF + 8}
          y2={ball.cy + COVER_HALF + 8}
          className={good ? 'stroke-ok' : 'stroke-bad'}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      {/* The crossing. */}
      <g className="stroke-fg" strokeWidth="2">
        <circle cx={ball.cx} cy={ball.cy} r={BALL_R + 6} className="fill-none" />
        <line x1={ball.cx} x2={ball.cx} y1={ball.cy - BALL_R - 12} y2={ball.cy - BALL_R - 2} />
        <line x1={ball.cx} x2={ball.cx} y1={ball.cy + BALL_R + 2} y2={ball.cy + BALL_R + 12} />
      </g>
      {/* The launcher. */}
      <line
        x1={ball.lx}
        y1={LAUNCHER_Y}
        x2={barrel.x}
        y2={barrel.y}
        className="stroke-fg-muted"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <rect
        x={ball.lx - 18}
        y={LAUNCHER_Y - 2}
        width="36"
        height="16"
        rx="4"
        className="fill-fg-muted"
      />
      {scene.preview && (
        <circle
          cx={scene.preview.x}
          cy={scene.preview.y}
          r={SHOT_R}
          className="fill-warn"
          opacity="0.4"
          data-testid="intercept-preview"
        />
      )}
      {scene.shot && (
        <circle
          cx={scene.shot.x}
          cy={scene.shot.y}
          r={SHOT_R}
          className="fill-warn stroke-surface"
          strokeWidth="2"
          data-testid="intercept-shot"
        />
      )}
    </svg>
  );
}

/** Where the field sits while there is none to draw (the countdown): the same box. */
const FIELD_BOX = 'aspect-[56/27] w-full';

function Play({ mode, seed, onOver }: PlayProps<InterceptResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  // Every frame of the run: the time the drawing is made at, handed to the reducer too, so a
  // ball starts, is settled and gives way to the next in the frame that reaches its moment.
  const [drawAt, setDrawAt] = useState(() => now());
  const animating = state.phase !== 'countdown' && state.phase !== 'over';
  useEffect(() => {
    if (!animating) return;
    let id = 0;
    const frame = () => {
      const t = now();
      setDrawAt(t);
      dispatch({ type: 'tick', now: t });
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [animating]);

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const shoot = () => dispatch({ type: 'fire', now: now() });
  useGameKeys((key) => {
    if (key !== ' ' && key !== 'Enter') return false;
    shoot();
    return true;
  });
  // Pointer presses must not leave focus on the button, or Space would press it again.
  const keepFocus = (e: MouseEvent) => e.preventDefault();

  const ball = currentBall(state);
  const scene = sceneAt(state, drawAt);
  const last = state.phase === 'result' ? state.trials.at(-1) : undefined;
  const errorMs = last ? interceptErrorMs(last) : null;
  const counting = state.phase === 'countdown';

  return (
    <PlayFrame
      title={intercept.title}
      status={
        counting
          ? undefined
          : `Ball ${Math.min(state.index + 1, INTERCEPT_TRIALS)} of ${INTERCEPT_TRIALS}`
      }
      progress={state.trials.length / INTERCEPT_TRIALS}
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop' })}
      wide
    >
      <div className="mt-5 sm:mt-8">
        {counting || !ball || !scene ? (
          <Countdown digit={state.frame} className={cn(FIELD_BOX, 'h-auto')} />
        ) : (
          <div
            className={FIELD_BOX}
            data-testid="intercept-stage"
            data-phase={state.phase}
            data-ball={state.index}
            data-fired={state.fireMs !== null || (last && last.fireMs !== null) ? 'true' : 'false'}
            data-error={last ? (errorMs ?? 'none') : undefined}
          >
            <Field ball={ball} scene={scene} errorMs={errorMs} />
          </div>
        )}
      </div>
      <div
        className="flex h-9 items-center justify-center text-center"
        data-testid="intercept-line"
      >
        {last ? (
          <Mark outcome={outcomeOf(errorMs)}>
            {errorText(errorMs)}
            <span className="text-fg-subtle tabular"> · {interceptCredit(errorMs)} points</span>
          </Mark>
        ) : state.phase === 'ready' ? (
          <p className="text-sm text-fg-muted">
            Watch the practice shot: the real one flies as fast.
          </p>
        ) : state.phase === 'moving' && state.fireMs !== null ? (
          <p className="text-sm text-fg-muted">Fired.</p>
        ) : null}
      </div>
      <div className="mx-auto mt-2 max-w-md">
        <ChoiceButton
          keys="Space"
          className="h-16 w-full text-lg"
          onMouseDown={keepFocus}
          onClick={shoot}
          data-testid="intercept-fire"
        >
          <CrosshairIcon className="size-5" aria-hidden />
          Fire
        </ChoiceButton>
      </div>
      <LiveRegion>
        {last
          ? `${errorText(errorMs)}, ${interceptCredit(errorMs)} points.`
          : state.phase === 'ready'
            ? `Ball ${state.index + 1}.`
            : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

// ---------------------------------------------------------------- the review

const COVER_WORDS = { short: 'Short', long: 'Long' } as const;
const ms = (v: number | null) => (v === null ? '–' : `${Math.abs(v)} ms`);
const lean = (v: number | null) =>
  v === null ? '–' : Math.abs(v) < 5 ? 'none' : `${Math.abs(v)} ms ${v < 0 ? 'early' : 'late'}`;

/** Every ball's error, early below the line and late above, with the full-credit band. */
function ErrorChart({ rv }: { rv: InterceptReview }) {
  const W = 360;
  const H = 190;
  const L = 38;
  const R = 8;
  const T = 8;
  const B = 22;
  const lim = INTERCEPT_ZERO_MS;
  const n = rv.rows.length;
  const x = (i: number) => L + ((i + 0.5) / n) * (W - L - R);
  const y = (v: number) => T + ((lim - Math.max(-lim, Math.min(lim, v))) / (2 * lim)) * (H - T - B);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full max-w-md"
      role="img"
      aria-label={`How early or late each shot landed, ball by ball. Bias ${lean(rv.all.biasMs)}, spread ${ms(rv.spreadMs)}.`}
      data-testid="intercept-chart"
    >
      <rect
        x={L}
        width={W - L - R}
        y={y(INTERCEPT_FULL_MS)}
        height={y(-INTERCEPT_FULL_MS) - y(INTERCEPT_FULL_MS)}
        className="fill-ok-soft"
      />
      {[lim, lim / 2, 0, -lim / 2, -lim].map((v) => (
        <g key={v}>
          <line
            x1={L}
            x2={W - R}
            y1={y(v)}
            y2={y(v)}
            className={v === 0 ? 'stroke-border-strong' : 'stroke-border'}
            strokeDasharray={v === 0 ? undefined : '3 4'}
          />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" className="fill-fg-muted">
            {v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}`}
          </text>
        </g>
      ))}
      <text x={L + 4} y={y(lim * 0.75) + 4} fontSize="11" className="fill-fg-subtle">
        late
      </text>
      <text x={L + 4} y={y(-lim * 0.75) + 4} fontSize="11" className="fill-fg-subtle">
        early
      </text>
      {rv.rows.map((r) =>
        r.errorMs === null ? (
          <text
            key={r.index}
            x={x(r.index)}
            y={y(0) + 5}
            textAnchor="middle"
            fontSize="14"
            className="fill-fg-subtle"
          >
            ×
          </text>
        ) : (
          <circle
            key={r.index}
            cx={x(r.index)}
            cy={y(r.errorMs)}
            r="6"
            className={cn(
              'stroke-surface',
              outcomeOf(r.errorMs) === 'right' ? 'fill-ok' : 'fill-bad',
            )}
            strokeWidth="2"
          >
            <title>
              Ball {r.index + 1}: {errorText(r.errorMs)}
            </title>
          </circle>
        ),
      )}
      {[0, n - 1].map((i) => (
        <text
          key={i}
          x={x(i)}
          y={H - 6}
          textAnchor="middle"
          fontSize="11"
          className="fill-fg-muted"
        >
          {i + 1}
        </text>
      ))}
    </svg>
  );
}

function TallyRow({ label, t }: { label: string; t: InterceptTally }) {
  return (
    <tr className="tabular">
      <th scope="row" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap text-fg-muted">
        {label}
      </th>
      <td className="py-1.5 pr-3 text-right">{t.total}</td>
      <td className="py-1.5 pr-3 text-right">{t.meanCredit ?? '–'}</td>
      <td className="py-1.5 pr-3 text-right whitespace-nowrap">{ms(t.meanAbsMs)}</td>
      <td className="py-1.5 text-right whitespace-nowrap">{lean(t.biasMs)}</td>
    </tr>
  );
}

function Review({ mode, result }: { mode: string; result: InterceptResult }) {
  const rv = reviewOf(result, mode);
  const covered = rv.covers !== null;
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            {
              label: 'Typical miss',
              value: ms(rv.all.meanAbsMs),
              note: 'mean, early or late',
            },
            { label: 'Bias', value: lean(rv.all.biasMs), note: 'mean of the shots' },
            { label: 'Spread', value: ms(rv.spreadMs), note: 'shot to shot' },
            {
              label: 'Direct hits',
              value: `${rv.hits} of ${rv.all.total}`,
              note: `within ${INTERCEPT_FULL_MS} ms${rv.noShots > 0 ? ` · ${rv.noShots} not fired` : ''}`,
              tone: 'ok',
            },
          ]}
        />
      </div>
      <ReviewSection title="Ball by ball">
        <ErrorChart rv={rv} />
        <p className="mt-1 text-xs text-fg-subtle">
          Milliseconds early (down) or late (up); the green band is a direct hit, × no shot.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm" data-testid="intercept-trials">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="pr-3 pb-1 text-left font-normal">Ball</th>
                <th className="pr-3 pb-1 text-left font-normal">Speed</th>
                {covered && <th className="pr-3 pb-1 text-left font-normal">Cover</th>}
                <th className="pr-3 pb-1 text-right font-normal">Shot</th>
                <th className="pb-1 text-right font-normal">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rv.rows.map((r) => (
                <tr key={r.index} className="tabular">
                  <td className="py-1 pr-3 text-fg-muted">{r.index + 1}</td>
                  <td className="py-1 pr-3">{SPEED_LABELS[r.trial.speed]}</td>
                  {covered && <td className="py-1 pr-3">{r.cover ? COVER_WORDS[r.cover] : '–'}</td>}
                  <td
                    className={cn(
                      'py-1 pr-3 text-right whitespace-nowrap',
                      outcomeOf(r.errorMs) === 'right' ? 'text-ok-text' : 'text-fg-muted',
                    )}
                  >
                    {errorText(r.errorMs)}
                  </td>
                  <td className="py-1 text-right">{r.credit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ReviewSection>
      <ReviewSection title={covered ? 'By speed and cover' : 'By speed'}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="intercept-breakdown">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="pb-1 text-left font-normal">
                  <span className="sr-only">Balls</span>
                </th>
                <th className="pr-3 pb-1 text-right font-normal">Balls</th>
                <th className="pr-3 pb-1 text-right font-normal">Points</th>
                <th className="pr-3 pb-1 text-right font-normal">Miss</th>
                <th className="pb-1 text-right font-normal">Bias</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rv.speeds.map((t, i) => (
                <TallyRow key={SPEED_LABELS[i]} label={SPEED_LABELS[i] ?? ''} t={t} />
              ))}
              {rv.covers && (
                <>
                  <TallyRow label={COVER_LABELS.short} t={rv.covers.short} />
                  <TallyRow label={COVER_LABELS.long} t={rv.covers.long} />
                </>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-fg-subtle">
          Points and miss are means a ball; bias is where the shots landed on average.
        </p>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="intercept-advice">
          {adviceOf(rv).map((tip) => (
            <p key={tip}>{tip}</p>
          ))}
          <p className="text-fg-subtle">{TYPICAL}</p>
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<InterceptResult>({
  spec: intercept,
  Play,
  Review,
  summarize(result, mode) {
    const rv = reviewOf(result, mode);
    const parts = [`${rv.all.total} balls`];
    if (rv.all.meanAbsMs !== null) parts.push(`typical miss ${rv.all.meanAbsMs} ms`);
    if (rv.all.biasMs !== null && Math.abs(rv.all.biasMs) >= 5)
      parts.push(`${lean(rv.all.biasMs)} on average`);
    return parts.join(' · ');
  },
  rules: (mode) => [
    'A ball runs along its track towards the ringed crossing. Fire once, so that your shot from the launcher below reaches the crossing just as the ball does.',
    'Before each ball moves, a faint practice shot flies the launcher’s line at the real shot’s speed. The ball’s speed, the distances and the shot’s speed change every time.',
    mode === 'covered'
      ? 'Before the crossing the ball goes behind a grey cover. Keep its pace in your head: it never changes speed.'
      : 'Judge the moment from the ball’s speed and how far it has to go, not from a count: it changes with every ball.',
    `Fire with Space or the button. A meeting within ${INTERCEPT_FULL_MS} ms scores 100; the points fall to 0 at ${INTERCEPT_ZERO_MS} ms early or late, and no shot scores 0. ${INTERCEPT_TRIALS} balls.`,
  ],
});
