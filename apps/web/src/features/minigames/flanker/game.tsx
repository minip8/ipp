'use client';
import {
  FLANKER_CLOCK_MS,
  FLANKER_OUTLINED,
  type FlankerDir,
  type FlankerResult,
  flanker,
  flankerOuterDir,
} from '@ipp/contracts';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { useCallback, useLayoutEffect, useReducer, useState } from 'react';
import {
  Countdown,
  LiveRegion,
  Mark,
  now,
  PlayFrame,
  PressButton,
  ReviewSection,
  ReviewStats,
  useGameKeys,
  useReportOver,
  useTickAt,
  useTicker,
} from '../shell/kit';
import { PracticeFrame, type PracticeProps } from '../shell/practice';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  accuracyPct,
  advice,
  currentRow,
  type FlankerRow,
  initRun,
  nextEventAt,
  practiceRows,
  resultOf,
  rowAnswer,
  runReducer,
  runScore,
  summarize,
  type Tally,
  TYPICAL,
} from './logic';

const VIEW_W = 500;
const VIEW_H = 100;
const ARROW_RIGHT = '-38,-11 4,-11 4,-28 38,0 4,28 4,11 -38,11';

const dirWord = (d: FlankerDir) => (d === 1 ? 'right' : 'left');

function Arrow({ x, dir, outlined }: { x: number; dir: FlankerDir; outlined: boolean }) {
  return (
    <polygon
      points={ARROW_RIGHT}
      transform={`translate(${x} ${VIEW_H / 2}) scale(${dir} 1)`}
      strokeLinejoin="round"
      className={outlined ? 'fill-none stroke-warn' : 'fill-accent stroke-accent'}
      strokeWidth={outlined ? 6 : 2}
    />
  );
}

const rowWords = (row: FlankerRow) =>
  `${row.style === FLANKER_OUTLINED ? 'Outlined' : 'Solid'} arrows: the middle one points ${dirWord(row.middle)}, the outer ones ${dirWord(flankerOuterDir(row.middle, row.congruent))}`;

function ArrowRow({ row }: { row: FlankerRow | null }) {
  const outlined = row?.style === FLANKER_OUTLINED;
  const outer = row ? flankerOuterDir(row.middle, row.congruent) : 1;
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className="w-full max-w-[460px]"
      role="img"
      aria-label={row ? rowWords(row) : 'Fixation dot'}
    >
      {row ? (
        [0, 1, 2, 3, 4].map((i) => (
          <Arrow key={i} x={50 + i * 100} dir={i === 2 ? row.middle : outer} outlined={outlined} />
        ))
      ) : (
        <circle cx={VIEW_W / 2} cy={VIEW_H / 2} r={7} className="fill-fg-muted" />
      )}
    </svg>
  );
}

function LegendArrow({ outlined }: { outlined: boolean }) {
  return (
    <svg viewBox="-42 -32 84 64" className="h-3.5 w-5 shrink-0" aria-hidden>
      <polygon
        points={ARROW_RIGHT}
        strokeLinejoin="round"
        className={outlined ? 'fill-none stroke-warn' : 'fill-accent stroke-accent'}
        strokeWidth={outlined ? 8 : 2}
      />
    </svg>
  );
}

function Prompt({ mode }: { mode: string }) {
  if (mode !== 'rule')
    return <p className="text-sm text-fg-muted">Which way does the middle arrow point?</p>;
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-fg-muted">
      <span className="inline-flex items-center gap-1.5">
        <LegendArrow outlined={false} /> Solid: the middle arrow
      </span>
      <span className="inline-flex items-center gap-1.5">
        <LegendArrow outlined /> Outlined: the outer arrows
      </span>
    </p>
  );
}

const MARK_TEXT = { right: 'Right', wrong: 'Wrong', timeout: 'Too slow' } as const;

const KEY_DIR: Record<string, FlankerDir> = { ArrowLeft: -1, ArrowRight: 1 };

function Sides({ onPress }: { onPress: (dir: FlankerDir) => void }) {
  return (
    <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-3">
      <PressButton
        keys="←"
        className="min-h-16 text-lg"
        onPress={() => onPress(-1)}
        data-testid="flanker-left"
      >
        <ArrowLeftIcon className="size-5" aria-hidden />
        Left
      </PressButton>
      <PressButton
        keys="→"
        className="min-h-16 text-lg"
        onPress={() => onPress(1)}
        data-testid="flanker-right"
      >
        Right
        <ArrowRightIcon className="size-5" aria-hidden />
      </PressButton>
    </div>
  );
}

function Play({ mode, seed, onOver }: PlayProps<FlankerResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  const tick = useCallback((t: number) => dispatch({ type: 'tick', now: t }), []);
  useTicker(tick);

  useTickAt(nextEventAt(state), tick);
  const shown = state.phase === 'row' ? state.index : null;
  useLayoutEffect(() => {
    if (shown === null) return;
    const id = requestAnimationFrame(() => dispatch({ type: 'drawn', index: shown, now: now() }));
    return () => cancelAnimationFrame(id);
  }, [shown]);

  useReportOver(state, resultOf, onOver);

  const answer = (dir: FlankerDir) => dispatch({ type: 'press', dir, now: now() });
  useGameKeys((key) => {
    const dir = KEY_DIR[key];
    if (!dir) return false;
    answer(dir);
    return true;
  });

  const row = currentRow(state);
  const last = state.trials.at(-1);
  const counting = state.phase === 'countdown';

  return (
    <PlayFrame
      title={flanker.title}
      clock={{ remainingMs: state.secondsLeft * 1000, totalMs: FLANKER_CLOCK_MS }}
      status={counting ? undefined : `Row ${state.index + 1}`}
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-6 flex min-h-10 items-center justify-center text-center sm:mt-10">
        <Prompt mode={mode} />
      </div>
      {counting ? (
        <Countdown digit={state.frame} className="mt-2" />
      ) : (
        <div
          className="mt-2 flex h-56 items-center justify-center"
          data-testid="flanker-stage"
          data-phase={state.phase}
          data-row={row ? state.index : undefined}
          data-style={row?.style}
        >
          <ArrowRow row={row} />
        </div>
      )}
      <div className="flex h-7 items-center justify-center" data-testid="flanker-mark">
        {last && (
          <Mark outcome={last.outcome === 'timeout' ? 'skipped' : last.outcome}>
            {MARK_TEXT[last.outcome]}
            {last.outcome !== 'timeout' && (
              <span className="text-fg-subtle tabular"> · {last.ms} ms</span>
            )}
          </Mark>
        )}
      </div>
      <Sides onPress={answer} />
      <LiveRegion>
        {row ? `${rowWords(row)}.` : last ? `${MARK_TEXT[last.outcome]}.` : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Practice({ mode, seed, onStart, onLeave }: PracticeProps) {
  const [rows] = useState(() => practiceRows(seed, mode));
  const [index, setIndex] = useState(0);
  const [given, setGiven] = useState<FlankerDir | null>(null);
  const row = rows[index] as FlankerRow;
  const press = (dir: FlankerDir) => {
    if (given === null) setGiven(dir);
  };
  useGameKeys((key) => {
    const dir = KEY_DIR[key];
    if (!dir) return false;
    press(dir);
    return true;
  });
  const right = rowAnswer(row);
  return (
    <PracticeFrame
      title={flanker.title}
      index={index}
      spoken={`${rowWords(row)}.`}
      mark={
        given && {
          outcome: given === right ? 'right' : 'wrong',
          text: `${given === right ? 'Right' : 'Wrong'}: the answer is ${dirWord(right)}`,
          why:
            row.style === FLANKER_OUTLINED
              ? `The arrows are outlined, so the outer four count. They point ${dirWord(right)}.`
              : `${mode === 'rule' ? 'The arrows are solid, so the middle one counts. It points' : 'Only the middle arrow counts. It points'} ${dirWord(right)}.`,
        }
      }
      onNext={() => {
        setIndex(index + 1);
        setGiven(null);
      }}
      onStart={onStart}
      onLeave={onLeave}
    >
      <div className="mt-6 flex min-h-10 items-center justify-center text-center sm:mt-10">
        <Prompt mode={mode} />
      </div>
      <div
        className="mt-2 flex h-36 items-center justify-center sm:h-44"
        data-testid="flanker-stage"
        data-style={row.style}
      >
        <ArrowRow row={row} />
      </div>
      <Sides onPress={press} />
    </PracticeFrame>
  );
}

const ms = (v: number | null) => (v === null ? '–' : `${v < 0 ? '−' : ''}${Math.abs(v)} ms`);
const pct = (t: Tally) => {
  const p = accuracyPct(t);
  return p === null ? '–' : `${p}%`;
};

function TallyRow({ label, t }: { label: string; t: Tally }) {
  return (
    <tr className="tabular">
      <th scope="row" className="py-1.5 pr-3 text-left font-normal whitespace-nowrap text-fg-muted">
        {label}
      </th>
      <td className="py-1.5 pr-3 text-right">{t.total}</td>
      <td className="py-1.5 pr-3 text-right">{pct(t)}</td>
      <td className="py-1.5 pr-3 text-right">{t.wrong}</td>
      <td className="py-1.5 pr-3 text-right max-sm:hidden">{t.timeouts}</td>
      <td className="py-1.5 text-right">{ms(t.meanMs)}</td>
    </tr>
  );
}

function Review({ mode, result }: { mode: string; result: FlankerResult }) {
  const s = summarize(result);
  const tips = advice(s, mode);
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
            {
              label: 'Arrows agree',
              value: ms(s.congruent.meanMs),
              note: 'mean time, right answers',
            },
            {
              label: 'Arrows disagree',
              value: ms(s.incongruent.meanMs),
              note: 'mean time, right answers',
            },
            {
              label: 'Interference',
              value: ms(s.interferenceMs),
              note: 'disagree less agree',
            },
          ]}
        />
      </div>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="flanker-advice">
          {tips.map((tip) => (
            <p key={tip}>{tip}</p>
          ))}
          <p className="text-fg-subtle">
            {TYPICAL}
            {s.interferenceMs !== null && ` Yours was ${ms(s.interferenceMs)}.`}
          </p>
        </div>
      </ReviewSection>
      <ReviewSection title="Where the misses were">
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="flanker-breakdown">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="pb-1 text-left font-normal">
                  <span className="sr-only">Rows</span>
                </th>
                <th className="pr-3 pb-1 text-right font-normal">Rows</th>
                <th className="pr-3 pb-1 text-right font-normal">Right</th>
                <th className="pr-3 pb-1 text-right font-normal">Wrong</th>
                <th className="pr-3 pb-1 text-right font-normal max-sm:hidden">Too slow</th>
                <th className="pb-1 text-right font-normal whitespace-nowrap">Mean time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <TallyRow label="Arrows agree" t={s.congruent} />
              <TallyRow label="Arrows disagree" t={s.incongruent} />
              {mode === 'rule' && (
                <>
                  <TallyRow label="Solid (middle)" t={s.styles[0]} />
                  <TallyRow label="Outlined (outer)" t={s.styles[1]} />
                  <TallyRow label="After a change" t={s.afterChange} />
                </>
              )}
            </tbody>
          </table>
        </div>
        {s.all.timeouts > 0 && (
          <p className="mt-2 text-xs text-fg-muted sm:hidden">
            {s.all.timeouts} {s.all.timeouts === 1 ? 'row' : 'rows'} timed out.
          </p>
        )}
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<FlankerResult>({
  spec: flanker,
  Play,
  Review,
  Practice,
  summarize(result) {
    const s = summarize(result);
    const parts = [`${s.all.total} rows`, `${pct(s.all)} right`];
    if (s.interferenceMs !== null) parts.push(`${s.interferenceMs} ms interference`);
    return parts.join(' · ');
  },
  rules: (mode) => [
    mode === 'rule'
      ? 'A row of five arrows appears. Solid arrows: answer the way the middle one points. Outlined arrows: answer the way the outer four point.'
      : 'A row of five arrows appears. Answer the way the middle one points; the outer four often point the other way.',
    mode === 'rule'
      ? 'The style changes without warning, so check it on every row.'
      : 'Keep your eyes on the dot in the centre between rows.',
    'Press Left or Right (the arrow keys or the buttons). A press before the arrows appear is ignored.',
    'You have 60 seconds and 2 seconds a row. A right answer scores 1; a wrong answer or a timeout costs 1.',
  ],
});
