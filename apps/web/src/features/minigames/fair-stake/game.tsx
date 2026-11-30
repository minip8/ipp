'use client';
/**
 * Fair stake: the play screen and the review. One bet at a time, the next up the moment the last
 * is answered: what is done, the event in large type, and the payout, in a block of fixed height
 * so a long event never moves the field. The stake is typed into a real text field kept focused
 * throughout, as arithmetic sprint's typed mode does (every pointer press elsewhere is cancelled,
 * so a phone keeps its keyboard up); the mark of the last answer, with the fair stake of a missed
 * one, sits in a reserved line under it.
 */
import { type FairStakeResult, fairStake, fairStakeMode } from '@ipp/contracts';
import { AlertCircleIcon, MinusIcon, SkipForwardIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { fieldClass } from '@/components/ui/input';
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
  useTicker,
} from '../shell/kit';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  currentBet,
  DRAFT_MAX,
  dollars,
  FAMILY_LABEL,
  initRun,
  type RunState,
  resultOf,
  reviewOf,
  runReducer,
  runScore,
} from './logic';

const SHAKE: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-6px)' },
  { transform: 'translateX(5px)' },
  { transform: 'translateX(-3px)' },
  { transform: 'translateX(0)' },
];

/** The fair stake of the last bet and its probability, after a miss: `$6 at p = 1/6`. */
function missLine(state: RunState): string | null {
  const last = state.answers.at(-1);
  const b = last ? state.bets[last.index] : undefined;
  if (!last || !b || last.outcome === 'right') return null;
  return `fair stake ${dollars(b.stake)} at p = ${b.event.num}/${b.event.den}`;
}

function LastMark({ state }: { state: RunState }) {
  const last = state.answers.at(-1);
  if (!last) return null;
  if (last.outcome === 'right') return <Mark outcome="right">Right</Mark>;
  return (
    <Mark outcome={last.outcome}>
      {last.outcome === 'wrong' ? 'Wrong' : 'Skipped'}
      <span aria-hidden className="px-1.5 text-fg-subtle">
        ·
      </span>
      <span className="text-fg tabular" data-testid="stake-worked">
        {missLine(state)}
      </span>
    </Mark>
  );
}

function spokenMark(state: RunState): string {
  const last = state.answers.at(-1);
  if (!last) return '';
  if (last.outcome === 'right') return 'Right. ';
  return `${last.outcome === 'wrong' ? 'Wrong' : 'Skipped'}: ${missLine(state)}. `;
}

function Play({ mode, seed, onOver }: PlayProps<FairStakeResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLDivElement>(null);

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  // The field has focus from the first frame (Start's tap is still the user's gesture), and a
  // press anywhere else is cancelled so it keeps it. Clicks still go through.
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const keep = (e: Event) => {
      if (e.target !== input.current) e.preventDefault();
    };
    document.addEventListener('pointerdown', keep);
    document.addEventListener('mousedown', keep);
    return () => {
      document.removeEventListener('pointerdown', keep);
      document.removeEventListener('mousedown', keep);
    };
  }, []);

  // Text that is not a stake: the field shakes (unless motion is reduced) and keeps it.
  const shakes = state.invalid?.count ?? 0;
  useEffect(() => {
    if (shakes === 0 || !field.current?.animate) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    field.current.animate(SHAKE, { duration: 260, easing: 'ease-out' });
  }, [shakes]);

  const bet = currentBet(state);
  const running = state.phase === 'running';
  const total = state.bets.length;

  return (
    <PlayFrame
      title={fairStake.title}
      clock={{ remainingMs: state.seconds * 1000, totalMs: state.clockMs }}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Bet ${Math.min(state.index + 1, total)} of ${total}`
      }
      score={runScore(state)}
      onStop={() => dispatch({ type: 'stop', now: now() })}
    >
      <div className="mt-6 sm:mt-12">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-44 sm:h-48" />
        ) : (
          <div className="flex h-44 flex-col items-center justify-end text-center sm:h-48">
            <p className="text-sm text-fg-muted" data-testid="stake-setup">
              {bet?.event.setup}
            </p>
            <p
              className="mt-2 flex min-h-[2lh] max-w-full items-center text-[1.625rem] leading-tight font-semibold tracking-tight text-balance break-words sm:min-h-0 sm:text-[2.5rem]"
              data-testid="stake-event"
            >
              <span className="mx-auto">{bet?.event.text}</span>
            </p>
            <p className="mt-3 text-sm text-fg-muted sm:text-base" data-testid="stake-terms">
              {bet && (
                <>
                  Win{' '}
                  <span className="font-semibold text-fg tabular" data-testid="stake-payout">
                    {dollars(String(bet.payout))}
                  </span>{' '}
                  if it happens, lose your stake if not
                </>
              )}
            </p>
          </div>
        )}
      </div>

      <div ref={field} className="relative mx-auto mt-5 w-full max-w-sm">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-xl text-fg-subtle"
        >
          $
        </span>
        <input
          ref={input}
          aria-label="Fair stake, in dollars"
          aria-describedby="stake-note"
          aria-invalid={state.invalid ? true : undefined}
          data-testid="stake-answer"
          inputMode="decimal"
          enterKeyHint="enter"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={running ? 'Fair stake' : undefined}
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
            'h-14 px-10 text-center text-2xl! font-medium tabular placeholder:text-base placeholder:font-normal sm:h-16 sm:text-3xl!',
          )}
        />
      </div>

      <div className="mx-auto mt-3 flex h-11 w-full max-w-sm items-center gap-2 text-sm">
        <div id="stake-note" className="min-w-0 flex-1" data-testid="stake-mark">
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
          aria-keyshortcuts="Shift+Enter"
          data-testid="stake-skip"
        >
          <SkipForwardIcon aria-hidden />
          Skip
          <Kbd keys="Shift+Enter" className="max-sm:hidden" aria-hidden />
        </Button>
      </div>

      <LiveRegion>
        {state.invalid
          ? state.invalid.note
          : bet
            ? `${spokenMark(state)}${bet.event.setup}. ${bet.event.text}. Win ${bet.payout} dollars if it happens, lose your stake if not.`
            : state.phase === 'countdown'
              ? `Starting in ${state.frame}`
              : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Review({ mode, result }: { mode: string; result: FairStakeResult }) {
  const r = reviewOf(result, mode);
  const unreached = r.bets - r.reached;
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
              note: `a bet; ${r.targetSec.toFixed(1)} s finishes`,
            },
          ]}
        />
      </div>
      {r.missed.length > 0 && (
        <ReviewSection title="Missed and skipped">
          <ul className="divide-y divide-border" data-testid="stake-missed">
            {r.missed.map((m, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: a finished run's list never reorders
                key={i}
                className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 py-2 tabular"
              >
                {m.mark === 'skipped' ? (
                  <MinusIcon className="size-3.5 self-center text-fg-subtle" aria-label="Skipped" />
                ) : (
                  <XIcon className="size-3.5 self-center text-bad" aria-label="Wrong" />
                )}
                <span className="min-w-0 break-words">
                  {m.event}, win {dollars(String(m.payout))}
                </span>
                <span className="font-medium">{dollars(m.stake)}</span>
                <span className="col-start-2 col-end-4 text-fg-muted">
                  {m.worked}
                  <span aria-hidden className="px-1.5 text-fg-subtle">
                    ·
                  </span>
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
        <div className="space-y-2 text-fg-muted" data-testid="stake-advice">
          <p className="text-fg">{r.standing}</p>
          {r.advice.map((a) => (
            <p key={a}>{a}</p>
          ))}
          {r.byFamily.length > 1 && (
            <ul
              className="grid gap-x-6 pt-1 text-xs tabular sm:grid-cols-2"
              data-testid="stake-families"
            >
              {r.byFamily.map((f) => (
                <li key={f.family} className="flex justify-between gap-3 py-0.5">
                  <span>{FAMILY_LABEL[f.family]}</span>
                  <span>
                    {f.right} of {f.total} right · {f.meanSec.toFixed(1)} s each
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

export default defineMinigameModule<FairStakeResult>({
  spec: fairStake,
  Play,
  Review,
  keyboard: () => 'decimal',
  summarize(result, mode) {
    const r = reviewOf(result, mode);
    return `${r.right} right, ${r.wrong} wrong, ${r.skipped} skipped of ${r.bets}`;
  },
  rules(mode) {
    const m = fairStakeMode(mode);
    return [
      `${m.bets} bets in ${m.clockMs / 60_000} minutes, one at a time, with no going back. No calculator and no paper.`,
      'Each bet names an event on fair dice, a shuffled 52-card deck or a fair coin, and a payout. You stake an amount: if the event happens you win the payout and keep your stake, if not you lose the stake.',
      'Type the stake that makes the bet fair, zero expected value: payout × p/(1 − p). It is exact, a whole number or cents like 7.50. Enter answers, Shift+Enter skips.',
      'A right answer scores 1, a wrong one costs 1 and a skip scores 0, so skip rather than guess.',
    ];
  },
});
