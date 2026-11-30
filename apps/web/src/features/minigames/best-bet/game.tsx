'use client';
/**
 * Best bet: the play screen and the review. The round's wagers sit side by side (stacked on a
 * phone) in a stage of fixed height, with Pass under them; a tap, or 1 to 4 and P, takes one.
 * While the mark is up every card shows its expected value in a line kept for it, so nothing
 * moves between rounds.
 */
import {
  type BestBetResult,
  type BestBetRound,
  type BestBetWager,
  bestBet,
  bestBetBestValue,
  bestBetEv,
  bestBetRoundMs,
  bestBetRoundPoints,
  bestBetWagerCount,
} from '@ipp/contracts';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';
import {
  ChoiceButton,
  Countdown,
  LiveRegion,
  Mark,
  now,
  type Outcome,
  PlayFrame,
  ReviewSection,
  ReviewStats,
  useGameKeys,
  useTicker,
} from '../shell/kit';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  bestOf,
  choiceText,
  evText,
  initRun,
  lastAnswer,
  money,
  type RunReview,
  remainingMs,
  resultOf,
  reviewOf,
  runReducer,
  scoreOf,
  wagerLabel,
  workedEv,
} from './logic';

const KEY_CHOICE: Record<string, number | 'pass'> = {
  '1': 0,
  '2': 1,
  '3': 2,
  '4': 3,
  p: 'pass',
  '0': 'pass',
};

/** The stage's height by the number of wagers: the countdown takes the same. */
const stageHeight = (count: number) =>
  count === 4 ? 'h-[21.5rem] sm:h-[13.75rem]' : 'h-[16.5rem] sm:h-[13.75rem]';

const signedPoints = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function markOf(r: BestBetRound): { outcome: Outcome; text: string } {
  const best = bestOf(r.wagers);
  const points = bestBetRoundPoints(r);
  const bestValue = evText(bestBetBestValue(r.wagers));
  const bestText =
    best === 'pass' ? 'best was to pass' : `best was ${wagerLabel(best)} at ${bestValue}`;
  if (r.choice === 'timed-out') return { outcome: 'skipped', text: `Time up · ${bestText}` };
  if (r.choice === best)
    return {
      outcome: 'right',
      text: best === 'pass' ? 'Right: none was worth taking' : `Best: ${bestValue}`,
    };
  return { outcome: 'wrong', text: `${signedPoints(points)} · ${bestText}` };
}

function WagerCard({
  index,
  wager,
  reveal,
  tone,
  disabled,
  onPick,
}: {
  index: number;
  wager: BestBetWager;
  /** Its EV, shown once the round is marked. */
  reveal: boolean;
  tone?: 'right' | 'wrong';
  disabled: boolean;
  onPick: () => void;
}) {
  const label = wagerLabel(index);
  const ev = evText(bestBetEv(wager));
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-label={`Wager ${label}: pay ${money(wager.stake)}, win ${money(wager.payout)} ${wager.text}${reveal ? `, worth ${ev}` : ''}`}
      data-testid={`bb-wager-${label}`}
      className={cn(
        'touch-hit grid h-[4.5rem] w-full grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-md border px-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none',
        'sm:flex sm:h-full sm:flex-col sm:items-stretch sm:gap-0 sm:p-4',
        tone === 'right'
          ? 'border-ok/60 bg-ok-soft'
          : tone === 'wrong'
            ? 'border-bad/60 bg-bad-soft'
            : 'border-border-strong bg-surface hover:bg-surface-3',
      )}
    >
      <Kbd keys={label} className="shrink-0" aria-hidden />
      <span className="min-w-0 sm:mt-3">
        <span className="flex items-baseline gap-x-3 text-base text-fg sm:flex-col sm:gap-0.5">
          <span>
            <span className="text-fg-muted">Pay </span>
            <span className="font-semibold tabular">{money(wager.stake)}</span>
          </span>
          <span>
            <span className="text-fg-muted">Win </span>
            <span className="font-semibold tabular">{money(wager.payout)}</span>
          </span>
        </span>
        <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-fg-muted sm:mt-2">
          {wager.text}
        </span>
      </span>
      <span
        className={cn(
          'h-5 w-16 text-right text-sm font-semibold tabular sm:mt-auto sm:w-auto sm:text-left',
          tone === 'right' ? 'text-ok-text' : tone === 'wrong' ? 'text-bad-text' : 'text-fg-muted',
        )}
        data-testid={`bb-ev-${label}`}
      >
        {reveal ? ev : ''}
      </span>
    </button>
  );
}

function Play({ mode, seed, onOver }: PlayProps<BestBetResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  const reported = useRef(false);
  useEffect(() => {
    if (state.phase !== 'over' || reported.current) return;
    reported.current = true;
    onOver(resultOf(state));
  }, [state, onOver]);

  const choose = (choice: number | 'pass') => dispatch({ type: 'choose', choice, now: now() });
  useGameKeys((key) => {
    const choice = KEY_CHOICE[key.toLowerCase()];
    if (choice === undefined) return false;
    choose(choice);
    return true;
  });

  const count = bestBetWagerCount(mode);
  const asking = state.phase === 'round';
  const marked = state.phase === 'feedback' ? lastAnswer(state) : null;
  const mark = marked ? markOf(marked) : null;
  const best = marked ? bestOf(marked.wagers) : null;
  const round = state.rounds[state.index];
  const toneOf = (c: number | 'pass') =>
    !marked
      ? undefined
      : c === best
        ? ('right' as const)
        : c === marked.choice
          ? ('wrong' as const)
          : undefined;

  return (
    <PlayFrame
      title={bestBet.title}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Round ${state.index + 1} of ${state.rounds.length}`
      }
      clock={
        state.phase === 'countdown'
          ? undefined
          : { remainingMs: remainingMs(state), totalMs: bestBetRoundMs(mode) }
      }
      score={state.phase === 'countdown' ? undefined : scoreOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
      wide={count === 4}
    >
      <div className="mt-5 sm:mt-8">
        {state.phase === 'countdown' || !round ? (
          <Countdown digit={state.frame} className={stageHeight(count)} />
        ) : (
          <div className={stageHeight(count)} data-testid="bb-stage">
            <p className="mb-2 text-sm text-fg-muted">Take the wager worth most on average</p>
            <div
              className={cn(
                'grid gap-2 sm:h-[12rem] sm:gap-3',
                count === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3',
              )}
              data-testid="bb-wagers"
            >
              {round.map((w, i) => (
                <WagerCard
                  key={w.key}
                  index={i}
                  wager={w}
                  reveal={marked !== null}
                  tone={toneOf(i)}
                  disabled={!asking}
                  onPick={() => choose(i)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="mt-3">
        <ChoiceButton
          keys="P"
          disabled={!asking}
          tone={toneOf('pass')}
          onClick={() => choose('pass')}
          data-testid="bb-pass"
          className="w-full"
        >
          Pass
        </ChoiceButton>
      </div>
      <div className="mt-3 flex h-6 items-center justify-center" data-testid="bb-feedback">
        {mark ? (
          <Mark outcome={mark.outcome}>{mark.text}</Mark>
        ) : asking ? (
          <p className="text-xs text-fg-subtle max-sm:hidden">
            Press 1 to {count} to take a wager, P to pass · EV = chance × win − stake
          </p>
        ) : null}
      </div>
      <LiveRegion>
        {mark ? `${mark.text}.` : asking ? `Round ${state.index + 1}: ${count} wagers.` : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

function Advice({ r }: { r: RunReview }) {
  const { losing, passed, short, timedOut } = r.tally;
  const lines: string[] = [];
  if (losing > 0) {
    const kinds = [
      r.longShots
        ? `${r.longShots === 1 ? 'one was a long shot' : `${r.longShots} were long shots`} whose big payout did not make up for the small chance`
        : '',
      r.favourites
        ? `${r.favourites === 1 ? 'one was a likely win' : `${r.favourites} were likely wins`} whose payout did not cover the stake`
        : '',
    ].filter(Boolean);
    lines.push(
      `You took ${losing === 1 ? 'a wager' : `${losing} wagers`} that lose on average${
        kinds.length ? ` (${kinds.join('; ')})` : ''
      }. Each cost 50 points: when no EV is clearly positive, Pass is worth more.`,
    );
  }
  if (passed > 0)
    lines.push(
      `You passed ${passed === 1 ? 'once' : `${passed} times`} when a wager was worth taking. Pass is only best when every wager is negative: a rough chance × win against the stake settles it.`,
    );
  if (short > 0)
    lines.push(
      `${short === 1 ? 'Once' : `${short} times`} you took a good wager but not the best. Put a number on every card before choosing: a big payout or a high chance is not a big EV.`,
    );
  if (timedOut >= 2)
    lines.push(
      'Several rounds ran out of time. Round the chances (11/36 is about 0.3) and the sums: the best is always at least a dollar ahead.',
    );
  if (lines.length === 0)
    lines.push(
      r.tally.best === r.rounds.length
        ? 'Every round right. Try four wagers, where the best is only a dollar or two ahead.'
        : 'Good judgement. The workings below show the rounds worth another look.',
    );
  return (
    <div className="space-y-2 text-fg-muted" data-testid="bb-advice">
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
    </div>
  );
}

function RoundWorking({ round, best }: { round: BestBetRound; best: number | 'pass' }) {
  const rows = [
    ...round.wagers.map((w, i) => ({
      id: i as number | 'pass',
      label: wagerLabel(i),
      what: `Pay ${money(w.stake)}, win ${money(w.payout)} ${w.text}`,
      working: workedEv(w),
      negative: bestBetEv(w).num < 0,
    })),
    { id: 'pass' as const, label: 'P', what: 'Pass', working: '$0', negative: false },
  ];
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => {
        const isBest = row.id === best;
        const picked = row.id === round.choice;
        return (
          <li key={row.label} className="flex items-baseline gap-2" data-best={isBest || undefined}>
            <span className="w-4 shrink-0 font-mono text-xs font-semibold text-fg-muted">
              {row.label}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block', isBest && 'font-medium text-ok-text')}>
                {row.what}
                {isBest && ' · best'}
                {picked && !isBest && <span className="text-bad-text"> · your choice</span>}
              </span>
              {row.id !== 'pass' && (
                <span
                  className={cn(
                    'block text-xs tabular',
                    row.negative ? 'text-bad-text' : 'text-fg-muted',
                  )}
                >
                  {row.working}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Review({ result }: { mode: string; result: BestBetResult }) {
  const r = reviewOf(result);
  const missed = r.rounds.filter((x) => !x.isBest);
  const n = result.rounds.length;
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Score', value: r.score, note: `of ${r.max}` },
            { label: 'Best choices', value: `${r.tally.best} of ${n}`, tone: 'ok' },
            {
              label: 'EV taken',
              value: evText(r.captured),
              note: `of ${evText(r.available)} on offer`,
            },
            {
              label: 'Time a round',
              value: `${(r.meanMs / 1000).toFixed(1)} s`,
              note: r.tally.timedOut ? `${r.tally.timedOut} timed out` : 'on average',
            },
          ]}
        />
      </div>
      {missed.length > 0 && (
        <ReviewSection title="Rounds worked out">
          <ul className="divide-y divide-border" data-testid="bb-missed">
            {missed.map(({ index, round, best, points }) => (
              <li key={index} className="space-y-2 py-3 first:pt-1">
                <p className="text-xs text-fg-muted">
                  Round {index + 1} ·{' '}
                  {round.choice === 'timed-out'
                    ? 'time ran out (0)'
                    : `you took ${choiceText(round.choice)} (${signedPoints(points)})`}
                  , the best was {best === 'pass' ? 'to pass' : `wager ${wagerLabel(best)}`}
                </p>
                <RoundWorking round={round} best={best} />
              </li>
            ))}
          </ul>
        </ReviewSection>
      )}
      <ReviewSection title="What to work on">
        <Advice r={r} />
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<BestBetResult>({
  spec: bestBet,
  Play,
  Review,
  summarize(result) {
    const r = reviewOf(result);
    return `${r.tally.best} best of ${result.rounds.length} · ${evText(r.captured)} of ${evText(r.available)} taken`;
  },
  rules: (mode) => [
    `Each round offers ${bestBetWagerCount(mode)} wagers. You pay the stake win or lose; a win pays the amount shown.`,
    'Take the one with the highest expected value (chance × win − stake), or pass when none is positive. Nothing is rolled.',
    `12 rounds of ${bestBetRoundMs(mode) / 1000} seconds. Tap a wager or press its number; P passes.`,
    'The best choice scores 100, a worse wager worth taking its share of the best, a wager that loses on average −50, and a pass when one was worth taking 0.',
  ],
});
