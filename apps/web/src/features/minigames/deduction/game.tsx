'use client';
/**
 * Hidden figure: the play screen and the review. At the top, the figure being built, large, with
 * the feedback on the last guess and the Guess button beside it; under it a row of four options
 * per attribute of the round; the guesses so far beside (or, on a phone, below). The rows take
 * the room of the mode's largest round from the start, so nothing moves as rounds grow.
 */
import { DEDUCTION_MAX_GUESSES, type DeductionResult, deduction } from '@ipp/contracts';
import { type CSSProperties, useCallback, useEffect, useReducer, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';
import {
  ChoiceButton,
  Countdown,
  LiveRegion,
  now,
  PlayFrame,
  ReviewSection,
  ReviewStats,
  useGameKeys,
  useTicker,
} from '../shell/kit';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import { FigureSvg, ValueIcon } from './figure';
import {
  ATTRIBUTE_INFO,
  alreadyGuessed,
  attributesOf,
  describeFigure,
  finishedRound,
  initRun,
  lastFeedback,
  type RoundReview,
  resultOf,
  reviewRun,
  roundLine,
  runReducer,
  scoreOf,
} from './logic';

/** The height of one row of options, with its gap (the rows' room is reserved from it). */
const ROW_REM = 4;

function Play({ mode, seed, onOver }: PlayProps<DeductionResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const between = finishedRound(state);
  const lastRound = state.index + 1 >= state.plan.length;
  const proceed = () => dispatch({ type: between ? 'next' : 'guess' });

  useGameKeys((key) => {
    if (key === 'ArrowUp') dispatch({ type: 'move', by: -1 });
    else if (key === 'ArrowDown') dispatch({ type: 'move', by: 1 });
    else if (key === 'ArrowLeft') dispatch({ type: 'cycle', by: -1 });
    else if (key === 'ArrowRight') dispatch({ type: 'cycle', by: 1 });
    else if (key === 'Enter') proceed();
    else return false;
    return true;
  });

  const n = state.choice.length;
  const attributes = attributesOf(n);
  const feedback = lastFeedback(state);
  const repeat = state.phase === 'guessing' ? alreadyGuessed(state) : -1;
  const shown = between ? between.hidden : state.choice;
  const maxRows = Math.max(...state.plan);
  const history = state.guesses.map((g, i) => ({ g, i })).reverse();

  return (
    <PlayFrame
      title={deduction.title}
      wide
      status={
        state.phase === 'countdown'
          ? undefined
          : `Round ${state.index + 1} of ${state.plan.length} · ${n} attributes`
      }
      progress={state.rounds.length / Math.max(1, state.plan.length)}
      score={scoreOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      {state.phase === 'countdown' ? (
        <div className="mt-6 sm:mt-10">
          <Countdown digit={state.frame} />
        </div>
      ) : (
        <div className="mt-4 grid items-start gap-x-8 gap-y-5 sm:mt-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="min-w-0">
            <div className="flex items-center gap-4 sm:gap-6">
              <div
                className={cn(
                  'shrink-0 rounded-lg border bg-surface p-1.5 sm:p-2',
                  between ? 'border-ok/60' : 'border-border',
                )}
              >
                <FigureSvg
                  figure={shown}
                  className="size-24 sm:size-36"
                  label={describeFigure(shown)}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="min-h-6 text-base font-semibold tabular sm:text-lg"
                  data-testid="ded-feedback"
                >
                  {between
                    ? roundLine(between)
                    : feedback !== null
                      ? `${feedback} of ${n} right`
                      : 'Build a figure, then guess'}
                </p>
                <p
                  className={cn(
                    'mt-0.5 min-h-10 text-xs sm:min-h-5 sm:text-sm',
                    repeat >= 0 ? 'text-warn-text' : 'text-fg-muted',
                  )}
                  data-testid="ded-note"
                >
                  {between
                    ? `The figure: ${describeFigure(between.hidden)}.`
                    : repeat >= 0
                      ? `You guessed this figure already (guess ${repeat + 1}): it will score the same.`
                      : `Guess ${state.guesses.length + 1} of ${DEDUCTION_MAX_GUESSES}`}
                </p>
                <Button
                  variant="primary"
                  size="lg"
                  className="mt-2 h-11 min-w-32"
                  onClick={proceed}
                  data-testid="ded-go"
                >
                  {between ? (lastRound ? 'See results' : 'Next round') : 'Guess'}
                  <Kbd keys="Enter" className="max-sm:hidden" aria-hidden />
                </Button>
                <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted max-sm:hidden">
                  <span className="inline-flex items-center gap-1">
                    <Kbd keys="↑" /> <Kbd keys="↓" /> attribute
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Kbd keys="←" /> <Kbd keys="→" /> value
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Kbd keys="Enter" /> {between ? 'next' : 'guess'}
                  </span>
                </p>
              </div>
            </div>
            <div
              className="mt-4 space-y-1 sm:min-h-(--ded-rows)"
              // The room of the mode's largest round, beside the history; on a phone the history
              // follows the rows directly.
              style={{ '--ded-rows': `${maxRows * ROW_REM}rem` } as CSSProperties}
              data-testid="ded-rows"
            >
              {attributes.map((a, i) => {
                const info = ATTRIBUTE_INFO[a];
                const value = between ? between.hidden[i] : state.choice[i];
                const active = !between && state.cursor === i;
                return (
                  <fieldset
                    key={a}
                    className={cn(
                      'grid grid-cols-[3.25rem_repeat(4,minmax(0,1fr))] items-center gap-1.5 rounded-md border p-1 sm:grid-cols-[4.5rem_repeat(4,minmax(0,1fr))]',
                      active ? 'border-accent/50 bg-surface-2' : 'border-transparent',
                    )}
                    data-testid={`ded-row-${a}`}
                    data-active={active || undefined}
                  >
                    <legend className="sr-only">{info.label}</legend>
                    <span aria-hidden className="pl-1 text-xs font-medium text-fg-muted">
                      {info.label}
                    </span>
                    {info.values.map((name, v) => (
                      <ChoiceButton
                        key={name}
                        selected={value === v}
                        disabled={!!between}
                        aria-label={`${info.label}: ${name}`}
                        className={cn(
                          'min-h-13 flex-col gap-0.5 px-0.5 py-1 text-2xs font-medium sm:text-xs',
                          between && value !== v && 'opacity-40',
                        )}
                        onClick={() => dispatch({ type: 'choose', attribute: i, value: v })}
                      >
                        <ValueIcon attribute={a} value={v} className="size-6" />
                        <span className="max-w-full truncate">{name}</span>
                      </ChoiceButton>
                    ))}
                  </fieldset>
                );
              })}
            </div>
          </div>
          <section aria-labelledby="ded-history-heading" data-testid="ded-history">
            <h2 id="ded-history-heading" className="text-xs font-medium text-fg-muted">
              Guesses <span className="tabular">{state.guesses.length}</span> of{' '}
              {DEDUCTION_MAX_GUESSES}
            </h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-fg-subtle">
                Each guess shows here with how many attributes it has right.
              </p>
            ) : (
              <ol className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
                {history.map(({ g, i }) => {
                  const right = g.filter((v, k) => v === state.hidden[k]).length;
                  return (
                    <li
                      key={i}
                      className="flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1"
                      data-testid="ded-history-item"
                    >
                      <span className="w-5 text-right text-xs text-fg-subtle tabular">{i + 1}</span>
                      <FigureSvg figure={g} className="size-10" compact label={describeFigure(g)} />
                      <span
                        className={cn(
                          'text-sm tabular',
                          right === n ? 'font-semibold text-ok-text' : 'text-fg',
                        )}
                      >
                        {right} of {n} right
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      )}
      <LiveRegion>
        {between
          ? `${roundLine(between)}. The figure: ${describeFigure(between.hidden)}.`
          : feedback !== null
            ? `Guess ${state.guesses.length}: ${feedback} of ${n} right.`
            : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function RoundBlock({ r, index }: { r: RoundReview; index: number }) {
  return (
    <li className="py-3 first:pt-0" data-testid="ded-review-round">
      <div className="flex items-center gap-3">
        <FigureSvg
          figure={r.hidden}
          className="size-11 shrink-0"
          compact
          label={describeFigure(r.hidden)}
        />
        <div className="min-w-0">
          <p className="font-medium">
            Round {index + 1} · {r.attributes} attributes
          </p>
          <p className="text-xs text-fg-muted">
            {roundLine({
              attributes: r.attributes,
              hidden: [...r.hidden],
              guesses: r.guesses.map((g) => [...g.guess]),
            })}
            {' · '}
            {describeFigure(r.hidden)}
          </p>
        </div>
      </div>
      <ol className="mt-2 space-y-1">
        {r.guesses.map((g, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: a finished round's guesses never reorder
            key={i}
            className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular"
            data-testid="ded-review-guess"
          >
            <span className="w-5 text-right text-xs text-fg-subtle">{i + 1}</span>
            <FigureSvg
              figure={g.guess}
              className="size-10 shrink-0"
              compact
              label={describeFigure(g.guess)}
            />
            <span className={cn('w-20', g.feedback === r.attributes && 'font-medium text-ok-text')}>
              {g.feedback} of {r.attributes} right
            </span>
            <span className="text-xs text-fg-muted">{g.possible} still possible</span>
            {g.ruledOut && (
              <span className="text-xs text-bad-text" data-testid="ded-ruled-out">
                could not have been right
              </span>
            )}
          </li>
        ))}
      </ol>
    </li>
  );
}

function Review({ result }: { mode: string; result: DeductionResult }) {
  const s = reviewRun(result);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Score', value: s.score, note: 'points' },
            { label: 'Rounds solved', value: `${s.solved} of ${s.rounds.length}`, tone: 'ok' },
            { label: 'Guesses', value: s.guesses, note: 'in total' },
            {
              label: 'Ruled out already',
              value: s.ruledOut,
              note: 'could not have been right',
              tone: 'bad',
            },
          ]}
        />
      </div>
      <ReviewSection title="Each round: your guesses, and how many figures were still possible after each">
        <ol className="divide-y divide-border" data-testid="ded-review-rounds">
          {s.rounds.map((r, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's rounds never reorder
            <RoundBlock key={i} r={r} index={i} />
          ))}
        </ol>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="ded-advice">
          {s.advice.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<DeductionResult>({
  spec: deduction,
  Play,
  Review,
  summarize(result) {
    const s = reviewRun(result);
    return `${s.solved} of ${s.rounds.length} found · ${s.guesses} guesses`;
  },
  rules: (mode) => [
    mode === 'deep'
      ? 'A figure is hidden: three to six attributes (shape, colour, fill, count, frame, mark), four values each.'
      : 'A figure is hidden: two to four attributes (shape, colour, fill, count), four values each.',
    'Build a figure and guess it. You are told how many attributes are right, not which.',
    'Five rounds, up to 12 guesses each. A round found in g guesses scores 2 × attributes + 2 − g points, at least 1; one not found scores 0.',
    'Arrow keys choose, Enter guesses. There is no clock.',
  ],
});
