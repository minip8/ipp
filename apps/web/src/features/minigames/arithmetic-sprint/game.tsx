'use client';
import {
  type ArithmeticSprintResult,
  arithmeticSprint,
  arithmeticSprintMode,
} from '@ipp/contracts';
import { AlertCircleIcon, MinusIcon, SkipForwardIcon, XIcon } from 'lucide-react';
import { useCallback, useReducer, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { fieldClass } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';
import {
  ChoiceButton,
  Countdown,
  FoldList,
  LiveRegion,
  Mark,
  now,
  PlayFrame,
  ReviewSection,
  ReviewStats,
  useGameKeys,
  useKeepFocus,
  useReportOver,
  useShake,
  useTicker,
} from '../shell/kit';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  currentQuestion,
  DRAFT_MAX,
  initRun,
  KIND_LABEL,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
  spokenSprint,
  workedLine,
} from './logic';

function LastMark({ state }: { state: RunState }) {
  const last = state.answers.at(-1);
  const q = last ? state.questions[last.index] : undefined;
  if (!last || !q) return null;
  if (last.outcome === 'right') return <Mark outcome="right">Right</Mark>;
  return (
    <Mark outcome={last.outcome}>
      {last.outcome === 'wrong' ? 'Wrong' : 'Skipped'}
      <span aria-hidden className="px-1.5 text-fg-subtle">
        ·
      </span>
      <span className="text-fg tabular" data-testid="sprint-worked">
        {workedLine(q)}
      </span>
    </Mark>
  );
}

function spokenMark(state: RunState): string {
  const last = state.answers.at(-1);
  const q = last ? state.questions[last.index] : undefined;
  if (!last || !q) return '';
  if (last.outcome === 'right') return 'Right. ';
  return `${last.outcome === 'wrong' ? 'Wrong' : 'Skipped'}: ${workedLine(q)}. `;
}

/**
 * What a phone's number pad lacks. The pad stays up for the whole run: a keyboard that changed
 * with the question would say that its answer is a fraction or below zero.
 */
function SignKey({
  name,
  disabled,
  onPress,
  children,
}: {
  name: string;
  disabled: boolean;
  onPress: () => void;
  children: string;
}) {
  return (
    <Button
      variant="secondary"
      className="h-auto w-12 shrink-0 text-xl"
      aria-label={name}
      disabled={disabled}
      onClick={onPress}
    >
      {children}
    </Button>
  );
}

const toggleMinus = (draft: string) =>
  /^\s*[-−]/.test(draft) ? draft.replace(/^\s*[-−]/, '') : `-${draft}`;

function Play({ mode, seed, onOver }: PlayProps<ArithmeticSprintResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const typed = state.typed;

  useReportOver(state, resultOf, onOver);

  useKeepFocus(input, typed);

  useShake(field, state.invalid?.count ?? 0);

  useGameKeys((key) => {
    if (typed) return false;
    if (/^[1-4]$/.test(key)) dispatch({ type: 'choose', option: Number(key) - 1, now: now() });
    else if (key === 's' || key === 'S' || key === ' ') dispatch({ type: 'skip', now: now() });
    else return false;
    return true;
  });

  const q = currentQuestion(state);
  const running = state.phase === 'running';
  const total = state.questions.length;
  const percent = q?.show === 'percent';

  return (
    <PlayFrame
      title={arithmeticSprint.title}
      clock={{ remainingMs: state.seconds * 1000, totalMs: state.clockMs }}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Question ${Math.min(state.index + 1, total)} of ${total}`
      }
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop', now: now() })}
    >
      <div className="mt-6 short-run:mt-2 sm:mt-12">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-32 sm:h-40" />
        ) : (
          <div className="flex h-32 flex-col items-center justify-end text-center sm:h-40">
            <p className="flex h-5 items-center text-sm text-fg-muted" data-testid="sprint-ask">
              {q?.drill.ask}
            </p>
            <p
              className="mt-2 max-w-full text-[2rem] leading-tight font-semibold tracking-tight break-words tabular sm:text-[3.25rem]"
              data-testid="sprint-question"
            >
              {q?.drill.text}
            </p>
          </div>
        )}
      </div>

      {typed ? (
        <div className="mx-auto mt-6 flex w-full max-w-sm items-stretch gap-2 short-run:mt-4">
          <SignKey
            name="Minus: change the sign"
            disabled={!running}
            onPress={() => dispatch({ type: 'edit', text: toggleMinus(state.draft) })}
          >
            −
          </SignKey>
          <div ref={field} className="relative min-w-0 flex-1">
            <input
              ref={input}
              aria-label="Your answer"
              aria-describedby="sprint-note"
              aria-invalid={state.invalid ? true : undefined}
              data-testid="sprint-answer"
              inputMode="decimal"
              enterKeyHint="enter"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={DRAFT_MAX}
              value={state.draft}
              onChange={(e) => dispatch({ type: 'edit', text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                dispatch({ type: e.shiftKey ? 'skip' : 'submit', now: now() });
              }}
              className={cn(
                fieldClass,
                'h-14 text-center text-2xl! font-medium tabular short-run:h-12 sm:h-16 sm:text-3xl!',
                percent && 'px-10',
              )}
            />
            {percent && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xl text-fg-subtle"
              >
                %
              </span>
            )}
          </div>
          <SignKey
            name="Fraction bar"
            disabled={!running}
            onPress={() => dispatch({ type: 'edit', text: `${state.draft}/` })}
          >
            /
          </SignKey>
        </div>
      ) : (
        <div
          className="mx-auto mt-6 grid w-full max-w-md grid-cols-2 gap-2 sm:gap-3"
          data-testid="sprint-options"
        >
          {[0, 1, 2, 3].map((i) => {
            const opt = q?.options[i];
            return (
              <ChoiceButton
                key={i}
                keys={String(i + 1)}
                disabled={!running}
                aria-label={opt ? `Option ${i + 1}: ${opt.label}` : `Option ${i + 1}`}
                onClick={() => dispatch({ type: 'choose', option: i, now: now() })}
                className="h-14 text-lg sm:h-16 sm:text-xl"
                data-testid={`sprint-option-${i + 1}`}
              >
                {opt?.label ?? ' '}
              </ChoiceButton>
            );
          })}
        </div>
      )}

      <div
        className={cn(
          'mx-auto mt-3 flex h-11 w-full items-center gap-2 text-sm',
          typed ? 'max-w-sm' : 'max-w-md',
        )}
      >
        <div id="sprint-note" className="min-w-0 flex-1" data-testid="sprint-mark">
          {state.invalid ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-bad-text">
              <AlertCircleIcon className="size-4 shrink-0" aria-hidden />
              {state.invalid.note}
            </span>
          ) : (
            <LastMark state={state} />
          )}
        </div>
        <Button
          variant="ghost"
          size="md"
          className="shrink-0 max-sm:h-11"
          disabled={!running}
          onClick={() => dispatch({ type: 'skip', now: now() })}
          aria-keyshortcuts={typed ? 'Shift+Enter' : 'S'}
          data-testid="sprint-skip"
        >
          <SkipForwardIcon aria-hidden />
          Skip
          <Kbd keys={typed ? 'Shift+Enter' : 'S'} className="max-sm:hidden" aria-hidden />
        </Button>
      </div>

      <LiveRegion>
        {state.invalid
          ? state.invalid.note
          : q
            ? `${spokenMark(state)}${spokenSprint(q)}`
            : state.phase === 'countdown'
              ? `Starting in ${state.frame}`
              : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Review({ mode, result }: { mode: string; result: ArithmeticSprintResult }) {
  const r = reviewOf(result, mode);
  const unreached = r.questions - r.reached;
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Right', value: r.right, tone: 'ok' },
            { label: 'Wrong', value: r.wrong, tone: 'bad', note: 'a point off each' },
            {
              label: 'Skipped',
              value: r.skipped,
              note: unreached > 0 ? `${unreached} not reached` : undefined,
            },
            {
              label: 'Pace',
              value: r.paceSec === null ? '–' : `${r.paceSec.toFixed(1)} s`,
              note: `a question; ${r.targetSec.toFixed(1)} s finishes`,
            },
          ]}
        />
      </div>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="sprint-advice">
          <p className="text-fg">{r.standing}</p>
          {r.advice.map((a) => (
            <p key={a}>{a}</p>
          ))}
          {r.byKind.length > 1 && (
            <ul
              className="grid gap-x-6 pt-1 text-xs tabular sm:grid-cols-2"
              data-testid="sprint-kinds"
            >
              {r.byKind.map((k) => (
                <li key={k.kind} className="flex justify-between gap-3 py-0.5">
                  <span>{KIND_LABEL[k.kind]}</span>
                  <span>
                    {k.right} of {k.total} right · {k.meanSec.toFixed(1)} s each
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ReviewSection>
      {result.missed.length > 0 && (
        <ReviewSection title="Missed and skipped">
          <FoldList items={result.missed} className="divide-y divide-border" testId="sprint-missed">
            {(m, i) => (
              <li
                key={i}
                className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-1.5 tabular sm:grid-cols-[1rem_minmax(0,16rem)_minmax(0,7rem)_minmax(0,1fr)]"
              >
                {m.given === null ? (
                  <MinusIcon className="size-3.5 self-center text-fg-subtle" aria-label="Skipped" />
                ) : (
                  <XIcon className="size-3.5 self-center text-bad" aria-label="Wrong" />
                )}
                <span className="min-w-0 break-words">{m.text}</span>
                <span className="font-medium">= {m.answer}</span>
                <span className="col-start-2 col-end-4 text-fg-muted sm:col-start-4">
                  {m.given === null ? (
                    'skipped'
                  ) : (
                    <>
                      you gave <span className="text-bad-text">{m.given}</span>
                    </>
                  )}
                </span>
              </li>
            )}
          </FoldList>
        </ReviewSection>
      )}
    </>
  );
}

export default defineMinigameModule<ArithmeticSprintResult>({
  spec: arithmeticSprint,
  Play,
  Review,
  keyboard: (mode) => (arithmeticSprintMode(mode).typed ? 'decimal' : null),
  summarize(result, mode) {
    const r = reviewOf(result, mode);
    return `${r.right} right, ${r.wrong} wrong, ${r.skipped} skipped of ${r.questions}`;
  },
  rules(mode) {
    const m = arithmeticSprintMode(mode);
    const minutes = m.clockMs / 60_000;
    return [
      `${m.questions} questions in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}, one at a time, with no going back. No calculator and no paper.`,
      m.typed
        ? 'Type each answer and press Enter: a fraction as 3/8, a percentage as its figure. Shift+Enter skips.'
        : 'Pick one of four answers with a tap or the keys 1 to 4. S or Space skips.',
      'A right answer scores 1, a wrong one costs 1 and a skip scores 0, so skip rather than guess blind.',
    ];
  },
});
