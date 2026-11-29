'use client';
/**
 * Code compare: the play screen and the review. The stage has a fixed height (the countdown,
 * the reference and its four candidates, the blank between rounds) and the mark of the last
 * round sits in a reserved line under it, so nothing moves from one round to the next. Picks come
 * from a tap on a candidate or keys 1 to 4.
 */
import {
  CODE_COMPARE_ROUNDS,
  CODE_COMPARE_WINDOWS,
  type CodeCompareMode,
  type CodeCompareResult,
  codeCompare,
  codeCompareWindowMs,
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
  BAR_STEP_MS,
  grouped,
  initRun,
  KIND_INFO,
  lastRound,
  percent,
  resultOf,
  runReducer,
  scoreOf,
  summarize,
  windowLeft,
} from './logic';

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** A code in its reading groups, the groups apart by a little space. */
function Code({ code, className, testId }: { code: string; className?: string; testId?: string }) {
  return (
    <span
      className={cn('inline-flex gap-[0.45em] font-mono font-semibold slashed-zero', className)}
      data-testid={testId}
    >
      {grouped(code).map((g, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a code's groups never reorder
        <span key={i}>{g}</span>
      ))}
    </span>
  );
}

function LastMark({ round }: { round: ReturnType<typeof lastRound> }) {
  if (!round) return null;
  if (round.outcome === 'right') return <Mark outcome="right">Right</Mark>;
  if (round.outcome === 'timeout') return <Mark outcome="skipped">Too slow</Mark>;
  return (
    <Mark outcome="wrong">
      Wrong{round.kind ? `: ${KIND_INFO[round.kind].label.toLowerCase()}` : ''}
    </Mark>
  );
}

function Play({ mode, seed, onOver }: PlayProps<CodeCompareResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(
    useCallback((t: number) => dispatch({ type: 'tick', now: t }), []),
    BAR_STEP_MS,
  );

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  useGameKeys((key) => {
    if (!/^[1-4]$/.test(key)) return false;
    dispatch({ type: 'pick', choice: Number(key) - 1, now: now() });
    return true;
  });

  const playing = state.phase === 'round' && state.round;
  const last = lastRound(state);

  return (
    <PlayFrame
      title={codeCompare.title}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Round ${state.index + 1} of ${CODE_COMPARE_ROUNDS}`
      }
      score={scoreOf(state)}
      progress={state.phase === 'countdown' ? undefined : windowLeft(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-6 h-[22.5rem] sm:mt-10 sm:h-[16.5rem]" data-testid="cc-stage">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-full" />
        ) : (
          <div className="flex h-full flex-col">
            <p className="text-center text-xs text-fg-muted">Find the identical code</p>
            <div className="mt-2 flex h-20 items-center justify-center rounded-lg border border-border bg-surface-2">
              {playing && (
                <Code
                  code={state.round?.reference ?? ''}
                  className="text-[2rem] leading-none tracking-wide sm:text-[2.5rem]"
                  testId="cc-reference"
                />
              )}
            </div>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
              {[0, 1, 2, 3].map((k) => {
                const code = playing ? state.round?.candidates[k] : undefined;
                return (
                  <ChoiceButton
                    key={k}
                    keys={String(k + 1)}
                    className="h-14 sm:h-16"
                    disabled={!playing}
                    aria-label={
                      code ? `Candidate ${k + 1}: ${[...code].join(' ')}` : `Candidate ${k + 1}`
                    }
                    data-testid={`cc-choice-${k}`}
                    onClick={() => dispatch({ type: 'pick', choice: k, now: now() })}
                  >
                    {code && (
                      <Code
                        code={code}
                        className="text-2xl leading-none tracking-wide sm:text-[1.75rem]"
                        testId={`cc-code-${k}`}
                      />
                    )}
                  </ChoiceButton>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="mt-3 flex h-6 justify-center" data-testid="cc-mark">
        <LastMark round={last} />
      </div>
      <LiveRegion>
        {playing
          ? `Round ${state.index + 1}. ${
              last
                ? last.outcome === 'right'
                  ? 'Last one right.'
                  : last.outcome === 'wrong'
                    ? 'Last one wrong.'
                    : 'Last one too slow.'
                : ''
            }`
          : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Review({ mode, result }: { mode: string; result: CodeCompareResult }) {
  const s = summarize(result);
  const half = CODE_COMPARE_ROUNDS / 2;
  const span = (from: number, to: number) =>
    `${seconds(codeCompareWindowMs(mode, from))} to ${seconds(codeCompareWindowMs(mode, to))}`;
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Right', value: s.right, tone: 'ok' },
            { label: 'Wrong', value: s.wrong, tone: 'bad', note: 'a point each' },
            { label: 'Too slow', value: s.timeout, note: 'cost nothing' },
            {
              label: 'Mean response',
              value: s.meanMs === null ? '–' : seconds(s.meanMs),
              note: 'of your picks',
            },
          ]}
        />
      </div>
      <ReviewSection title="What fooled you">
        <ul className="divide-y divide-border" data-testid="cc-kinds">
          {s.fooledBy.map(({ kind, count }) => {
            const info = KIND_INFO[kind];
            return (
              <li key={kind} className="flex items-baseline gap-3 py-2">
                <span
                  className={cn(
                    'w-6 shrink-0 text-right font-semibold tabular',
                    count > 0 ? 'text-bad-text' : 'text-fg-subtle',
                  )}
                >
                  {count}
                </span>
                <div className="min-w-0">
                  <p className="font-medium">{info.label}</p>
                  <p className="text-fg-muted">{info.description}</p>
                  <p className="mt-0.5 text-xs text-fg-muted">
                    For example{' '}
                    <span className="font-mono text-fg slashed-zero">{info.example[0]}</span> shown
                    as <span className="font-mono text-fg slashed-zero">{info.example[1]}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </ReviewSection>
      <ReviewSection title="As the window shrank">
        <dl className="grid grid-cols-2 gap-4 tabular" data-testid="cc-halves">
          <div>
            <dt className="text-xs text-fg-muted">
              Rounds 1 to {half}
              <span className="block">{span(0, half - 1)} a round</span>
            </dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {percent(s.firstHalf.accuracy)}
              <span className="ml-1.5 text-xs font-normal text-fg-muted">
                {s.firstHalf.right} of {s.firstHalf.played}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-fg-muted">
              Rounds {half + 1} to {CODE_COMPARE_ROUNDS}
              <span className="block">{span(half, CODE_COMPARE_ROUNDS - 1)} a round</span>
            </dt>
            <dd className="mt-0.5 text-lg font-semibold">
              {s.secondHalf.played ? percent(s.secondHalf.accuracy) : 'Not reached'}
              {s.secondHalf.played > 0 && (
                <span className="ml-1.5 text-xs font-normal text-fg-muted">
                  {s.secondHalf.right} of {s.secondHalf.played}
                </span>
              )}
            </dd>
          </div>
        </dl>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="cc-advice">
          {s.advice.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<CodeCompareResult>({
  spec: codeCompare,
  Play,
  Review,
  summarize(result) {
    const s = summarize(result);
    return `${s.right} right, ${s.wrong} wrong, ${s.timeout} too slow`;
  },
  rules(mode) {
    const w = CODE_COMPARE_WINDOWS[mode as CodeCompareMode] ?? CODE_COMPARE_WINDOWS.standard;
    return [
      'A code appears with four candidates under it. One is identical; each of the others has two characters swapped or one character changed.',
      `Pick the identical one with a tap or keys 1 to 4 before the window closes: ${seconds(w.first)} on the first round, shrinking to ${seconds(w.last)} by round ${CODE_COMPARE_ROUNDS}.`,
      'A right pick scores a point and a wrong one loses a point. A round you let pass scores nothing.',
    ];
  },
});
