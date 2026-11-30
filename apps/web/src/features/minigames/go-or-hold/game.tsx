'use client';
/**
 * Go or hold: the play screen and the review. The cue sits above a stage of fixed size (the
 * countdown, the dot of a blank, or the shape), with the mark of the last shape in a reserved
 * line under it and one large Go button below, so nothing moves from shape to shape. Shapes are
 * drawn in the text colour, filled or as a thick outline, so the two fills differ without
 * relying on colour. A new rule outlines the cue for its first shape.
 */
import {
  GO_OR_HOLD_FALSE_ALARM_POINTS,
  GO_OR_HOLD_HIT_POINTS,
  GO_OR_HOLD_MISS_POINTS,
  GO_OR_HOLD_SPEED_POINTS,
  type GoOrHoldOutcome,
  type GoOrHoldResult,
  goOrHold,
  goOrHoldOutcome,
  goOrHoldPoints,
  goOrHoldTiming,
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
  advice,
  currentItem,
  FRESH,
  type Holds,
  initRun,
  nextEventAt,
  percent,
  resultOf,
  ruleWord,
  runReducer,
  runScore,
  shapeName,
  summarize,
} from './logic';

/** One shape in a 100 by 100 box: solid ones filled, outlined ones a thick stroke. */
export function ShapeGlyph({
  shape,
  fill,
  className,
}: {
  shape: number;
  fill: number;
  className?: string;
}) {
  const outlined = fill === 1;
  const paint = {
    className: outlined ? 'fill-none stroke-fg' : 'fill-fg stroke-fg',
    strokeWidth: outlined ? 9 : 3,
    strokeLinejoin: 'round' as const,
  };
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={shapeName(shape, fill)}>
      {shape === 0 ? (
        <circle cx={50} cy={50} r={40} {...paint} />
      ) : shape === 1 ? (
        <rect x={12} y={12} width={76} height={76} rx={3} {...paint} />
      ) : (
        <polygon points="50,9 92,86 8,86" {...paint} />
      )}
    </svg>
  );
}

const cueText = (rule: number) => `Go on: ${ruleWord(rule)}`;

const MARK: Record<GoOrHoldOutcome, { outcome: 'right' | 'wrong'; text: string }> = {
  hit: { outcome: 'right', text: 'Hit' },
  held: { outcome: 'right', text: 'Held' },
  'false-alarm': { outcome: 'wrong', text: 'Should have held' },
  miss: { outcome: 'wrong', text: 'Missed a target' },
};

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function Play({ mode, seed, onOver }: PlayProps<GoOrHoldResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  // The ticker is a fallback; a timer at the next due moment puts each shape up on time, so a
  // reaction time is measured from when the shape was really drawn.
  const due = nextEventAt(state);
  useEffect(() => {
    if (due === null) return;
    const id = window.setTimeout(
      () => dispatch({ type: 'tick', now: now() }),
      Math.max(0, due - now()),
    );
    return () => window.clearTimeout(id);
  }, [due]);

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const press = () => dispatch({ type: 'press', now: now() });
  useGameKeys((key) => {
    if (key !== ' ' && key !== 'Enter') return false;
    press();
    return true;
  });

  const { count } = goOrHoldTiming(mode);
  const item = currentItem(state);
  const upcoming = state.items[Math.min(state.index, state.items.length - 1)];
  const isNew = state.phase !== 'countdown' && !!upcoming?.ruleChange;
  const last = state.trials.at(-1);
  const lastOutcome = last ? MARK[goOrHoldOutcome(last)] : null;
  const counting = state.phase === 'countdown';

  return (
    <PlayFrame
      title={goOrHold.title}
      status={counting ? undefined : `Shape ${Math.min(state.index + 1, count)} of ${count}`}
      progress={state.trials.length / count}
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div
        className={cn(
          'relative mx-auto mt-6 flex h-20 max-w-md items-center justify-center rounded-lg border-2 sm:mt-10',
          isNew ? 'border-accent bg-accent-soft/30' : 'border-border bg-surface',
        )}
        data-testid="goh-cue"
        data-rule={upcoming?.rule}
        data-new={isNew || undefined}
      >
        <p
          className={cn(
            'absolute inset-x-0 top-1 text-center text-xs font-medium text-accent-text',
            !isNew && 'invisible',
          )}
        >
          New rule
        </p>
        <p className="text-xl font-semibold sm:text-2xl">
          {upcoming ? cueText(upcoming.rule) : ''}
        </p>
      </div>
      {counting ? (
        <Countdown digit={state.frame} className="mt-2" />
      ) : (
        <div
          className="mt-2 flex h-56 items-center justify-center"
          data-testid="goh-stage"
          data-phase={state.phase}
          data-item={item ? state.index : undefined}
        >
          {item ? (
            <ShapeGlyph shape={item.shape} fill={item.fill} className="size-36 sm:size-40" />
          ) : (
            <span aria-hidden className="size-3 rounded-full bg-fg-muted" />
          )}
        </div>
      )}
      <div className="flex h-7 items-center justify-center" data-testid="goh-mark">
        {last && lastOutcome && (
          <Mark outcome={lastOutcome.outcome}>
            {lastOutcome.text}
            <span className="text-fg-subtle tabular">
              {' '}
              · {signed(goOrHoldPoints(last, mode))}
              {last.ms !== null && ` · ${last.ms} ms`}
            </span>
          </Mark>
        )}
      </div>
      <div className="mx-auto mt-4 max-w-md">
        <ChoiceButton
          keys="Space"
          className="min-h-20 w-full text-xl"
          onClick={press}
          data-testid="goh-go"
        >
          Go
        </ChoiceButton>
      </div>
      <p className="mt-3 text-center text-xs text-fg-subtle max-sm:hidden">
        Space for a target; do nothing for any other shape
      </p>
      <LiveRegion>
        {[
          lastOutcome ? `${lastOutcome.text}.` : '',
          isNew && upcoming ? `New rule: ${ruleWord(upcoming.rule)}.` : '',
          item ? shapeName(item.shape, item.fill) : '',
        ]
          .filter(Boolean)
          .join(' ')}
      </LiveRegion>
    </PlayFrame>
  );
}

const ms = (v: number | null) => (v === null ? '–' : `${v} ms`);

function HoldsRow({ label, h }: { label: string; h: Holds }) {
  return (
    <tr className="tabular">
      <th scope="row" className="py-1.5 pr-3 text-left font-normal text-fg-muted">
        {label}
      </th>
      <td className="py-1.5 pr-3 text-right">{h.n}</td>
      <td className="py-1.5 pr-3 text-right">{h.falseAlarms}</td>
      <td className="py-1.5 text-right">{percent(h.rate)}</td>
    </tr>
  );
}

const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
/** Mistakes listed in the review; the rest are counted. */
const MISTAKES_SHOWN = 12;

function Review({ mode, result }: { mode: string; result: GoOrHoldResult }) {
  const s = summarize(result, mode);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            {
              label: 'Hit rate',
              value: percent(s.hitRate),
              note: `${s.hits} of ${s.targets} targets`,
            },
            {
              label: 'False alarms',
              value: percent(s.holds.rate),
              note: `${s.holds.falseAlarms} of ${s.holds.n} to hold`,
            },
            {
              label: 'After a change',
              value: percent(s.afterChange.rate),
              note: `false alarms, first ${FRESH} shapes`,
            },
            { label: 'Reaction time', value: ms(s.hitMs), note: 'mean, hits' },
          ]}
        />
      </div>
      <ReviewSection title="Where the false alarms were">
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="goh-holds">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="pb-1 text-left font-normal">
                  <span className="sr-only">Shapes to hold</span>
                </th>
                <th className="pr-3 pb-1 text-right font-normal">To hold</th>
                <th className="pr-3 pb-1 text-right font-normal whitespace-nowrap">False alarms</th>
                <th className="pb-1 text-right font-normal">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <HoldsRow label={`First ${FRESH} after a change`} h={s.afterChange} />
              <HoldsRow label="The rest" h={s.later} />
              <HoldsRow label="The last rule's targets" h={s.lures} />
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-fg-muted">
          The last rule's targets are shapes to hold that the rule before wanted.
          {s.falseAlarmMs !== null &&
            ` Your false alarms came after ${s.falseAlarmMs} ms on average.`}
        </p>
      </ReviewSection>
      <ReviewSection title="Your mistakes">
        {s.mistakes.length === 0 ? (
          <p className="text-fg-muted">None: every target pressed and every other shape held.</p>
        ) : (
          <ul className="divide-y divide-border" data-testid="goh-mistakes">
            {s.mistakes.slice(0, MISTAKES_SHOWN).map((m) => (
              <li key={m.n} className="flex items-center gap-3 py-1.5">
                <ShapeGlyph shape={m.trial.shape} fill={m.trial.fill} className="size-8 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate">
                    <span className="text-fg-muted tabular">Shape {m.n}</span> ·{' '}
                    {cueText(m.trial.rule)}
                  </p>
                  <p className="text-xs text-fg-muted">
                    {m.outcome === 'false-alarm'
                      ? `Pressed at ${m.trial.ms} ms on a ${shapeName(m.trial.shape, m.trial.fill)}: it was one to hold`
                      : `A ${shapeName(m.trial.shape, m.trial.fill)}, a target, let go by`}
                    {m.sinceChange !== null &&
                      m.sinceChange < FRESH &&
                      ` · ${ordinal(m.sinceChange + 1)} shape of a new rule`}
                    {m.lure && ' · the last rule wanted it'}
                  </p>
                </div>
                <span className="shrink-0 text-bad-text tabular">{signed(m.points)}</span>
              </li>
            ))}
          </ul>
        )}
        {s.mistakes.length > MISTAKES_SHOWN && (
          <p className="mt-1 text-xs text-fg-muted">
            and {s.mistakes.length - MISTAKES_SHOWN} more.
          </p>
        )}
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="goh-advice">
          {advice(s, mode).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<GoOrHoldResult>({
  spec: goOrHold,
  Play,
  Review,
  summarize(result, mode) {
    const s = summarize(result, mode);
    return `${s.hits} of ${s.targets} hits · ${s.holds.falseAlarms} false alarms · ${ms(s.hitMs)}`;
  },
  rules: (mode) => {
    const { count, windowMs } = goOrHoldTiming(mode);
    const window = windowMs === 1000 ? 'a second' : `${windowMs / 1000} seconds`;
    return [
      'Shapes appear one at a time: circles, squares and triangles, solid or outlined. The cue above says which are targets, by shape ("Go on: circles") or by fill ("Go on: outlined").',
      'Press Space or Go for a target, as fast as you can; do nothing for any other shape. Most shapes are targets, so holding back is the hard part.',
      'The cue changes every few shapes: a shape that was a target a moment ago may be one to hold.',
      `${count} shapes, ${window} each. A hit scores ${GO_OR_HOLD_HIT_POINTS} and up to ${GO_OR_HOLD_SPEED_POINTS} more for speed; a press on a shape to hold costs ${-GO_OR_HOLD_FALSE_ALARM_POINTS}, a missed target ${-GO_OR_HOLD_MISS_POINTS}.`,
    ];
  },
});
