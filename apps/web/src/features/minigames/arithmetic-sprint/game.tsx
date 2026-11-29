'use client';
/**
 * Arithmetic sprint: the play screen and the review. One question at a time, the next up the
 * moment the last is answered; the mark of the last answer sits in a reserved line under the
 * answers, so nothing moves. Choice modes answer with four large buttons (or keys 1 to 4);
 * the typed mode with a real text field kept focused throughout, as the mental math drill's run
 * screen does: every pointer press elsewhere on the page is cancelled, so a tap never takes
 * focus from the field and a phone keeps its keyboard up.
 */
import {
  type ArithmeticSprintResult,
  arithmeticSprint,
  arithmeticSprintMode,
} from '@ipp/contracts';
import { AlertCircleIcon, MinusIcon, SkipForwardIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { fieldClass } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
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

const SHAKE: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-6px)' },
  { transform: 'translateX(5px)' },
  { transform: 'translateX(-3px)' },
  { transform: 'translateX(0)' },
];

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

function Play({ mode, seed, onOver }: PlayProps<ArithmeticSprintResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const typed = state.typed;

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  // Typed: the field has focus from the first frame (Start's tap is still the user's gesture),
  // and a press anywhere else is cancelled so it keeps it. Clicks still go through.
  useLayoutEffect(() => {
    if (typed) input.current?.focus({ preventScroll: true });
  }, [typed]);
  useEffect(() => {
    if (!typed) return;
    const keep = (e: Event) => {
      if (e.target !== input.current) e.preventDefault();
    };
    document.addEventListener('pointerdown', keep);
    document.addEventListener('mousedown', keep);
    return () => {
      document.removeEventListener('pointerdown', keep);
      document.removeEventListener('mousedown', keep);
    };
  }, [typed]);

  // Text that is not an answer: the field shakes (unless motion is reduced) and keeps it.
  const shakes = state.invalid?.count ?? 0;
  useEffect(() => {
    if (shakes === 0 || !field.current?.animate) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    field.current.animate(SHAKE, { duration: 260, easing: 'ease-out' });
  }, [shakes]);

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
      <div className="mt-6 sm:mt-12">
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
        <div ref={field} className="relative mx-auto mt-6 w-full max-w-sm">
          <input
            ref={input}
            aria-label="Your answer"
            aria-describedby="sprint-note"
            aria-invalid={state.invalid ? true : undefined}
            data-testid="sprint-answer"
            inputMode={q?.drill.inputMode ?? 'decimal'}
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
              'h-14 text-center text-2xl! font-medium tabular sm:h-16 sm:text-3xl!',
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
      {result.missed.length > 0 && (
        <ReviewSection title="Missed and skipped">
          <ul className="divide-y divide-border" data-testid="sprint-missed">
            {result.missed.map((m, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's list never reorders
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
            ))}
          </ul>
        </ReviewSection>
      )}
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
    return [
      `${m.questions} questions in ${m.clockMs / 60_000} minutes, one at a time, with no going back. No calculator and no paper.`,
      m.typed
        ? 'Type each answer and press Enter: a fraction as 3/8, a percentage as its figure. Shift+Enter skips.'
        : 'Pick one of four answers with a tap or the keys 1 to 4. S or Space skips.',
      'A right answer scores 1, a wrong one costs 1 and a skip scores 0, so skip rather than guess blind.',
    ];
  },
});
