'use client';
/**
 * Stop the needle: the play screen and the review. The stage has a fixed size for the most dials
 * a round has, each dial a round button with a reserved line for its mark under it, so nothing
 * moves from round to round. The zone is a hatched band with solid edges and a centre line, so it
 * reads without its colour.
 *
 * The needle is drawn every animation frame from the contract's pure angle of the time since its
 * sweep began (`needleAngle`, on the kit's `now`), written straight to the SVG rather than through
 * React state, and frozen at the press's own angle once its dial is stopped: what is drawn is what
 * is marked, and the browser spec's fake clock moves it like the real one. There is no CSS
 * animation and nothing flashes; the needle has to move, so reduced motion changes nothing here.
 */
import {
  type StopTheNeedleResult,
  stopTheNeedle,
  stopTheNeedleCredit,
  stopTheNeedleOutcome,
  stopTheNeedleRounds,
  stopTheNeedleTurns,
} from '@ipp/contracts';
import {
  type PointerEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
} from 'react';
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
  advice,
  currentDials,
  type DialStop,
  hitPct,
  initRun,
  type NeedleDial,
  type NeedleSummary,
  needleAngle,
  resultOf,
  reviewDial,
  runReducer,
  runScore,
  type StopReview,
  summarize,
  sweepAt,
  type Tally,
  TYPICAL,
  timingWords,
} from './logic';

/** A point on the dial: degrees clockwise from the top, radius in the 220-unit view. */
const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
};

/** The zone's band between two radii, from its middle less half its width to the middle plus. */
function bandPath(zone: number, width: number, rIn: number, rOut: number) {
  const a0 = zone - width / 2;
  const a1 = zone + width / 2;
  return `M${pt(a0, rOut)} A${rOut} ${rOut} 0 0 1 ${pt(a1, rOut)} L${pt(a1, rIn)} A${rIn} ${rIn} 0 0 0 ${pt(a0, rIn)} Z`;
}

const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

/** A short arc round the hub with an arrowhead: the way the needle turns, before it moves. */
function DirectionArrow({ dir }: { dir: 1 | -1 }) {
  const r = 32;
  const from = -38 * dir;
  const to = 38 * dir;
  const a = (to * Math.PI) / 180;
  // The tip, a little on along the tangent, and the base across the radius.
  const [x, y] = [Math.sin(a) * r, -Math.cos(a) * r];
  const [tx, ty] = [Math.cos(a) * dir, Math.sin(a) * dir];
  const [nx, ny] = [Math.sin(a), -Math.cos(a)];
  const head = `${x + tx * 9},${y + ty * 9} ${x + nx * 6},${y + ny * 6} ${x - nx * 6},${y - ny * 6}`;
  return (
    <g className="text-fg-subtle" data-dir={dir}>
      <path
        d={`M${pt(from, r)} A${r} ${r} 0 0 ${dir === 1 ? 1 : 0} ${pt(to, r)}`}
        className="fill-none stroke-current"
        strokeWidth="3"
      />
      <polygon points={head} className="fill-current" />
    </g>
  );
}

/** The face of a dial and its zone; `mini` is the review's, drawn heavier to read at 48 px. */
function DialFace({ dial, mini }: { dial: NeedleDial; mini?: boolean }) {
  const id = useId().replace(/:/g, '');
  const rIn = mini ? 38 : 54;
  const rOut = 97;
  return (
    <>
      <defs>
        <pattern
          id={`${id}-hatch`}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="3.5" height="9" className="fill-accent" opacity="0.55" />
        </pattern>
      </defs>
      <circle r="99" className="fill-surface-2 stroke-border-strong" strokeWidth={mini ? 5 : 2} />
      {!mini &&
        TICKS.map((a) => (
          <line
            key={a}
            x1={0}
            y1={-86}
            x2={0}
            y2={-97}
            transform={`rotate(${a})`}
            className="stroke-border-strong"
            strokeWidth="2"
          />
        ))}
      <path d={bandPath(dial.zone, dial.width, rIn, rOut)} className="fill-accent/15" />
      <path d={bandPath(dial.zone, dial.width, rIn, rOut)} fill={`url(#${id}-hatch)`} />
      <path
        d={bandPath(dial.zone, dial.width, rIn, rOut)}
        className="fill-none stroke-accent"
        strokeWidth={mini ? 6 : 3}
        strokeLinejoin="round"
      />
      {!mini && <DirectionArrow dir={dial.dir} />}
      {!mini && (
        <line
          x1={0}
          y1={-rIn + 4}
          x2={0}
          y2={-rOut - 2}
          transform={`rotate(${dial.zone})`}
          className="stroke-accent-text"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      )}
    </>
  );
}

function NeedleShape({ mini, faded }: { mini?: boolean; faded?: boolean }) {
  return (
    <g opacity={faded ? 0.35 : 1}>
      <line
        x1={0}
        y1={mini ? 0 : 14}
        x2={0}
        y2={-88}
        className="stroke-fg"
        strokeWidth={mini ? 12 : 6}
        strokeLinecap="round"
      />
      <circle r={mini ? 14 : 9} className="fill-fg" />
    </g>
  );
}

/**
 * A needle that turns by itself: every frame it is placed at its angle `now() − from` ms into
 * the sweep (still before it, held at its press or its time limit after).
 */
function LiveNeedle({
  dial,
  mode,
  from,
  stop,
  index,
}: {
  dial: NeedleDial;
  mode: string;
  /** When the sweep begins or began; null when there is none. */
  from: number | null;
  stop: DialStop;
  index: number;
}) {
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = ref.current;
      if (!el) return;
      const a = from === null ? dial.start : needleAngle(dial, mode, now() - from, stop);
      el.setAttribute('transform', `rotate(${a.toFixed(2)})`);
      el.setAttribute('data-angle', a.toFixed(1));
    };
    place();
    if (from === null || stop !== null) return;
    let frame = requestAnimationFrame(function loop() {
      place();
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [dial, mode, from, stop]);
  return (
    <g ref={ref} data-testid={`stn-needle-${index}`}>
      <NeedleShape faded={stop !== null && stop.pressMs === null} />
    </g>
  );
}

const minus = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** The mark under a dial once it is done: its credit, and in `single` how early or late. */
function DialMark({
  dial,
  stop,
  detailed,
}: {
  dial: NeedleDial;
  stop: DialStop;
  detailed: boolean;
}) {
  if (stop === null) return null;
  const r = reviewDial({ ...dial, pressMs: stop.pressMs });
  if (r.outcome === 'miss') return <Mark outcome="skipped">Missed {minus(r.credit)}</Mark>;
  return (
    <Mark outcome={r.outcome === 'hit' ? 'right' : 'wrong'}>
      {r.outcome === 'hit' || !detailed ? minus(r.credit) : `Outside ${minus(r.credit)}`}
      {detailed && r.offsetMs !== null && (
        <span className="text-fg-subtle tabular"> · {timingWords(r.offsetMs)}</span>
      )}
    </Mark>
  );
}

function Play({ mode, seed, onOver }: PlayProps<StopTheNeedleResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(
    useCallback((t: number) => dispatch({ type: 'tick', now: t }), []),
    50,
  );

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const multi = mode === 'multi';
  const press = (dial: number) => dispatch({ type: 'press', dial, now: now() });
  useGameKeys((key) => {
    if (!multi && (key === ' ' || key === 'Enter' || key === '1')) press(0);
    else if (multi && (key === '1' || key === '2' || key === '3')) press(Number(key) - 1);
    else return false;
    return true;
  });

  const counting = state.phase === 'countdown';
  const dials = counting ? [] : currentDials(state);
  const from = sweepAt(state);
  const total = stopTheNeedleRounds(mode);
  const n = dials.length;
  const lastDone = state.phase === 'result' ? state.done.at(-1) : undefined;

  // A pointer press is taken as the pointer goes down, the moment it is meant; a click with no
  // pointer (a screen reader, Enter on a focused dial) presses too. A second press of a stopped
  // dial changes nothing, so the two never count twice.
  const onPointerDown = (k: number) => (e: PointerEvent) => {
    if (e.button === 0) press(k);
  };

  return (
    <PlayFrame
      title={stopTheNeedle.title}
      status={
        counting
          ? undefined
          : multi
            ? `Round ${Math.min(state.index + 1, total)} of ${total} · ${n} dials`
            : `Dial ${Math.min(state.index + 1, total)} of ${total}`
      }
      progress={state.done.length / total}
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-6 flex min-h-10 items-center justify-center text-center sm:mt-10">
        <p className="text-sm text-fg-muted">
          {multi
            ? 'Stop every needle in its hatched zone: press 1, 2 or 3, or tap the dial.'
            : 'Stop the needle in the hatched zone: press Space or tap the dial.'}
        </p>
      </div>
      {counting ? (
        <Countdown digit={state.frame} className="mt-2 h-[19rem]" />
      ) : (
        <div
          className="mt-2 flex h-[19rem] items-center justify-center"
          data-testid="stn-stage"
          data-phase={state.phase}
          data-round={state.index}
        >
          <div
            className={cn(
              'grid w-full items-start',
              n === 1
                ? 'max-w-[248px] grid-cols-1'
                : n === 2
                  ? 'max-w-[460px] grid-cols-2 gap-4 sm:gap-8'
                  : 'max-w-[624px] grid-cols-3 gap-3 sm:gap-6',
            )}
          >
            {dials.map((d, k) => {
              const stop = state.stops[k] ?? null;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: a round's dials are fixed by position
                <div key={k} className="flex min-w-0 flex-col items-center">
                  <button
                    type="button"
                    aria-label={`Dial ${k + 1}${stop ? ', stopped' : ''}`}
                    className="relative aspect-square w-full touch-manipulation rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                    onPointerDown={onPointerDown(k)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      if (e.detail === 0) press(k);
                    }}
                    data-testid={`stn-dial-${k}`}
                    data-state={stop === null ? 'sweeping' : stopTheNeedleOutcome(d, stop.pressMs)}
                  >
                    <svg viewBox="-110 -110 220 220" className="size-full" aria-hidden>
                      <DialFace dial={d} />
                      <LiveNeedle dial={d} mode={mode} from={from} stop={stop} index={k} />
                    </svg>
                    {multi && (
                      <Kbd
                        keys={String(k + 1)}
                        className="absolute top-0 left-0 max-sm:hidden"
                        aria-hidden
                      />
                    )}
                  </button>
                  <div
                    className="mt-2 flex h-6 max-w-full items-center justify-center"
                    data-testid={`stn-mark-${k}`}
                  >
                    <DialMark dial={d} stop={stop} detailed={!multi} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <LiveRegion>
        {lastDone
          ? lastDone.dials
              .map(
                (d, k) =>
                  `${multi ? `Dial ${k + 1}: ` : ''}${
                    d.pressMs === null ? 'missed' : minus(stopTheNeedleCredit(d, d.pressMs))
                  }.`,
              )
              .join(' ')
          : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

// ---------------------------------------------------------------- the review

function MiniDial({ s, label }: { s: StopReview; label: string }) {
  return (
    <svg
      viewBox="-110 -110 220 220"
      className="size-12 shrink-0"
      role="img"
      aria-label={`${label}: ${s.dial.speed} degrees a second, ${
        s.outcome === 'miss'
          ? 'never stopped'
          : `stopped ${s.outcome === 'hit' ? 'in' : 'outside'} the zone${s.offsetMs === null ? '' : `, ${timingWords(s.offsetMs)}`}`
      }, ${minus(s.credit)}`}
    >
      <DialFace dial={s.dial} mini />
      {s.angle !== null && (
        <g transform={`rotate(${s.angle.toFixed(1)})`}>
          <NeedleShape mini />
        </g>
      )}
      {s.angle === null && <circle r="14" className="fill-fg-subtle" />}
    </svg>
  );
}

function DialCell({ s, label }: { s: StopReview; label: string }) {
  return (
    <li className="flex w-[4.5rem] flex-col items-center text-center" data-outcome={s.outcome}>
      <MiniDial s={s} label={label} />
      <span
        className={cn(
          'mt-1 text-xs font-medium tabular',
          s.outcome === 'hit' ? 'text-fg' : 'text-bad-text',
        )}
      >
        {s.outcome === 'miss' ? 'Missed' : minus(s.credit)}
      </span>
      <span className="text-2xs whitespace-nowrap text-fg-muted tabular">
        {s.offsetMs === null ? (s.outcome === 'miss' ? '–' : 'far off') : timingWords(s.offsetMs)}
      </span>
    </li>
  );
}

const pct = (t: Tally) => {
  const p = hitPct(t);
  return p === null ? '–' : `${p}%`;
};
const errMs = (v: number | null) => (v === null ? '–' : `±${v} ms`);

function TallyRow({ label, note, t }: { label: string; note?: string; t: Tally }) {
  return (
    <tr className="tabular">
      <th scope="row" className="py-1.5 pr-3 text-left font-normal text-fg-muted">
        <span className="whitespace-nowrap">{label}</span>
        {note && <span className="block text-2xs text-fg-subtle max-sm:hidden">{note}</span>}
      </th>
      <td className="py-1.5 pr-3 text-right">{t.total}</td>
      <td className="py-1.5 pr-3 text-right">{pct(t)}</td>
      <td className="py-1.5 pr-3 text-right whitespace-nowrap">{timingWords(t.biasMs)}</td>
      <td className="py-1.5 text-right whitespace-nowrap max-sm:hidden">{errMs(t.errorMs)}</td>
    </tr>
  );
}

function DialsSection({ s, multi }: { s: NeedleSummary; multi: boolean }) {
  if (!multi)
    return (
      <ul className="flex flex-wrap gap-x-1 gap-y-3" data-testid="stn-review-dials">
        {s.rounds.map((r, i) =>
          r.map((d) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: dials are in run order
            <DialCell key={i} s={d} label={`Dial ${i + 1}`} />
          )),
        )}
      </ul>
    );
  return (
    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2" data-testid="stn-review-dials">
      {s.rounds.map((r, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rounds are in run order
        <div key={i} className="flex items-start gap-2">
          <span className="w-14 shrink-0 pt-3.5 text-xs text-fg-muted">Round {i + 1}</span>
          <ul className="flex gap-1">
            {r.map((d, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a round's dials are fixed by position
              <DialCell key={k} s={d} label={`Round ${i + 1} dial ${k + 1}`} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Review({ mode, result }: { mode: string; result: StopTheNeedleResult }) {
  const s = summarize(result);
  const multi = mode === 'multi';
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            {
              label: 'In the zone',
              value: pct(s.all),
              note: `${s.all.hits} of ${s.all.total} dials`,
            },
            { label: 'Timing', value: timingWords(s.all.biasMs), note: 'on average' },
            { label: 'Error', value: errMs(s.all.errorMs), note: 'either way, on average' },
            {
              label: 'Missed',
              value: s.all.misses,
              note: `${s.all.outside} stopped outside`,
              tone: s.all.misses + s.all.outside > 0 ? 'bad' : undefined,
            },
          ]}
        />
      </div>
      <ReviewSection title={multi ? 'Each round' : 'Each dial'}>
        <DialsSection s={s} multi={multi} />
        <p className="mt-3 text-xs text-fg-subtle">
          The hatched band is the zone; the needle is where you stopped it. Early and late are in
          milliseconds of the needle’s travel.
        </p>
      </ReviewSection>
      <ReviewSection title={multi ? 'By speed and by dials at once' : 'By speed'}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="stn-speed">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="pb-1 text-left font-normal">
                  <span className="sr-only">Dials</span>
                </th>
                <th className="pr-3 pb-1 text-right font-normal">Dials</th>
                <th className="pr-3 pb-1 text-right font-normal whitespace-nowrap">In zone</th>
                <th className="pr-3 pb-1 text-right font-normal">Timing</th>
                <th className="pb-1 text-right font-normal max-sm:hidden">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {s.bands.map((b) => (
                <TallyRow key={b.id} label={b.label} note={b.note} t={b.tally} />
              ))}
              {multi &&
                s.bySize.map((b) => (
                  <TallyRow
                    key={b.size}
                    label={b.size === 2 ? 'Two at once' : 'Three at once'}
                    t={b.tally}
                  />
                ))}
            </tbody>
          </table>
        </div>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="stn-advice">
          {advice(s, mode).map((tip) => (
            <p key={tip}>{tip}</p>
          ))}
          <p className="text-fg-subtle">{TYPICAL}</p>
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<StopTheNeedleResult>({
  spec: stopTheNeedle,
  Play,
  Review,
  summarize(result) {
    const s = summarize(result);
    const parts = [`${s.all.total} dials`, `${pct(s.all)} in the zone`];
    if (s.all.biasMs !== null) parts.push(timingWords(s.all.biasMs));
    return parts.join(' · ');
  },
  rules: (mode) => [
    mode === 'multi'
      ? 'Two dials sweep at once, then three, each at its own speed and direction. Stop each needle inside its hatched zone: press its number (1, 2 or 3) or tap the dial.'
      : 'A needle sweeps round the dial at a steady speed. Stop it inside the hatched zone: press Space or tap the dial.',
    `A stop on the zone’s centre line scores 100, falling to 50 at its edges. A stop outside the zone, or a needle not stopped within ${stopTheNeedleTurns(mode) === 3 ? 'three' : 'two'} turns, costs 25.`,
    mode === 'multi'
      ? '10 rounds: five of two dials, then five of three. Each dial stops once; the round ends when all have.'
      : '20 dials, one at a time. Speed, direction and zone change every dial, and the needles get faster and the zones narrower as you go.',
  ],
});
