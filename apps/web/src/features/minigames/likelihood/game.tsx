'use client';
import {
  type LikelihoodQuestion,
  type LikelihoodResult,
  likelihood,
  likelihoodQuestionMs,
  likelihoodRightOrder,
} from '@ipp/contracts';
import { useCallback, useReducer } from 'react';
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
  useReportOver,
  useTicker,
} from '../shell/kit';
import { PracticeFrame, type PracticeProps } from '../shell/practice';
import { defineMinigameModule, type PlayProps } from '../shell/types';
import {
  anchorFigures,
  GUESS_BLIND,
  GUESS_KNOWING_TOP,
  initRun,
  LETTERS,
  lastAnswer,
  orderText,
  percent,
  practiceReducer,
  practiceRun,
  type RunAction,
  type RunReview,
  type RunState,
  remainingMs,
  resultOf,
  reviewOf,
  runReducer,
  SWAP_BANDS,
  scoreOf,
  shortFraction,
  signed,
} from './logic';

const KEY_CARD: Record<string, number> = { a: 0, b: 1, c: 2, '1': 0, '2': 1, '3': 2 };

function markOf(q: LikelihoodQuestion) {
  const right = likelihoodRightOrder(q.events);
  if (q.answer === 'skipped') return { outcome: 'skipped' as const, text: 'Skipped', right };
  if (q.answer === 'timed-out') return { outcome: 'skipped' as const, text: 'Time up', right };
  const ok = q.answer.every((v, i) => v === right[i]);
  return {
    outcome: ok ? ('right' as const) : ('wrong' as const),
    text: ok ? 'Right' : 'Wrong',
    right,
  };
}

function EventCard({
  index,
  text,
  rank,
  reveal,
  tone,
  disabled,
  onPick,
}: {
  index: number;
  text: string;
  rank: number | null;
  reveal: string | null;
  tone?: 'right' | 'wrong';
  disabled: boolean;
  onPick: () => void;
}) {
  const letter = LETTERS[index] ?? '?';
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-pressed={rank !== null}
      aria-label={`${letter}: ${text}${rank ? `, ranked ${rank}` : ''}${reveal ? `, ${reveal}` : ''}`}
      data-testid={`lh-card-${letter}`}
      data-rank={rank ?? ''}
      className={cn(
        'touch-hit flex h-[5.75rem] w-full items-center gap-3 rounded-md border px-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none sm:h-[4.75rem] sm:px-4',
        tone === 'right'
          ? 'border-ok/60 bg-ok-soft'
          : tone === 'wrong'
            ? 'border-bad/60 bg-bad-soft'
            : rank !== null
              ? 'border-accent/60 bg-accent-soft/40'
              : 'border-border-strong bg-surface hover:bg-surface-3',
      )}
    >
      <Kbd keys={letter} className="shrink-0" aria-hidden />
      <span className="line-clamp-3 min-w-0 flex-1 text-[0.9375rem] leading-snug text-fg sm:text-base">
        {text}
      </span>
      <span className="flex w-14 shrink-0 flex-col items-end gap-1 sm:w-auto sm:flex-row-reverse sm:items-center sm:gap-3">
        <span
          className={cn(
            'flex size-7 items-center justify-center rounded-full border text-sm font-semibold tabular',
            rank !== null
              ? 'border-transparent bg-accent text-accent-fg'
              : 'border-dashed border-border-strong text-transparent',
          )}
          data-testid={`lh-rank-${letter}`}
        >
          {rank ?? '·'}
        </span>
        <span
          className={cn(
            'h-4 text-xs font-medium tabular sm:w-12 sm:text-right sm:text-sm sm:leading-4',
            tone === 'right'
              ? 'text-ok-text'
              : tone === 'wrong'
                ? 'text-bad-text'
                : 'text-fg-muted',
          )}
          data-testid={`lh-chance-${letter}`}
        >
          {reveal}
        </span>
      </span>
    </button>
  );
}

interface BoardProps {
  state: RunState;
  dispatch: (a: RunAction) => void;
}

function useBoardKeys(dispatch: BoardProps['dispatch']) {
  useGameKeys((key) => {
    const card = KEY_CARD[key.toLowerCase()];
    if (card !== undefined) dispatch({ type: 'pick', card });
    else if (key === 'Backspace') dispatch({ type: 'backspace' });
    else if (key === 'Enter') dispatch({ type: 'submit', now: now() });
    else if (key.toLowerCase() === 's') dispatch({ type: 'skip', now: now() });
    else return false;
    return true;
  });
}

function Cards({ state, dispatch }: BoardProps) {
  const asking = state.phase === 'question';
  const marked = state.phase === 'feedback' ? lastAnswer(state) : null;
  const given = marked && Array.isArray(marked.answer) ? marked.answer : null;
  const right = marked && likelihoodRightOrder(marked.events);
  const ranks = given ?? (asking ? state.picked : []);
  return (
    <>
      <p className="mb-2 text-sm text-fg-muted">Most likely first</p>
      <div className="space-y-2" data-testid="lh-cards">
        {state.questions[state.index]?.map((e, i) => {
          const at = ranks.indexOf(i);
          const rank = at >= 0 ? at + 1 : null;
          const tone =
            given && right
              ? given[right.indexOf(i)] === i
                ? ('right' as const)
                : ('wrong' as const)
              : undefined;
          return (
            <EventCard
              key={e.key}
              index={i}
              text={e.text}
              rank={rank}
              reveal={marked ? percent(e.p) : null}
              tone={tone}
              disabled={!asking}
              onPick={() => dispatch({ type: 'pick', card: i })}
            />
          );
        })}
      </div>
    </>
  );
}

function Actions({ state, dispatch }: BoardProps) {
  const asking = state.phase === 'question';
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <ChoiceButton
        keys="S"
        disabled={!asking}
        onClick={() => dispatch({ type: 'skip', now: now() })}
        data-testid="lh-skip"
        className="text-fg-muted"
      >
        Skip
      </ChoiceButton>
      <ChoiceButton
        keys="Enter"
        disabled={!asking || state.picked.length < 3}
        onClick={() => dispatch({ type: 'submit', now: now() })}
        data-testid="lh-submit"
        className="border-accent/50 bg-accent-soft/40"
      >
        Submit
      </ChoiceButton>
    </div>
  );
}

function spokenOf(state: RunState): string {
  if (state.phase !== 'question') return '';
  if (state.picked.length === 3) return `Ranked ${orderText(state.picked)}. Press Enter to submit.`;
  if (state.picked.length > 0) return '';
  const events = state.questions[state.index]?.map((e, i) => `${LETTERS[i]}: ${e.text}.`) ?? [];
  return `Question ${state.index + 1}. ${events.join(' ')}`;
}

function Play({ mode, seed, onOver }: PlayProps<LikelihoodResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  useReportOver(state, resultOf, onOver);

  useBoardKeys(dispatch);

  const asking = state.phase === 'question';
  const marked = state.phase === 'feedback' ? lastAnswer(state) : null;
  const mark = marked ? markOf(marked) : null;

  return (
    <PlayFrame
      title={likelihood.title}
      status={
        state.phase === 'countdown'
          ? undefined
          : `Question ${state.index + 1} of ${state.questions.length}`
      }
      clock={
        state.phase === 'countdown'
          ? undefined
          : { remainingMs: remainingMs(state), totalMs: likelihoodQuestionMs(mode) }
      }
      score={state.phase === 'countdown' ? undefined : scoreOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-5 sm:mt-8">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-[19.5rem] sm:h-[16.5rem]" />
        ) : (
          <div className="h-[19.5rem] sm:h-[16.5rem]" data-testid="lh-stage">
            <Cards state={state} dispatch={dispatch} />
          </div>
        )}
      </div>
      <Actions state={state} dispatch={dispatch} />
      <div className="mt-3 flex h-6 items-center justify-center" data-testid="lh-feedback">
        {mark ? (
          <Mark outcome={mark.outcome}>
            {mark.outcome === 'right'
              ? 'Right'
              : `${mark.text} · the order was ${orderText(mark.right)}`}
          </Mark>
        ) : asking ? (
          <p className="text-xs text-fg-subtle max-sm:hidden">
            Tap or press A, B, C in order · Backspace undoes · Enter submits
          </p>
        ) : null}
      </div>
      <LiveRegion>
        {mark ? `${mark.text}. Most likely first: ${orderText(mark.right)}.` : spokenOf(state)}
      </LiveRegion>
    </PlayFrame>
  );
}

function Practice({ mode, seed, onStart, onLeave }: PracticeProps) {
  const [state, dispatch] = useReducer(practiceReducer, null, () => practiceRun(mode, seed));
  useBoardKeys(dispatch);
  const marked = state.phase === 'feedback' ? lastAnswer(state) : null;
  const mark = marked && markOf(marked);
  return (
    <PracticeFrame
      title={likelihood.title}
      index={state.index}
      spoken={spokenOf(state)}
      mark={
        mark && {
          outcome: mark.outcome,
          text: `${mark.text}: the order is ${orderText(mark.right)}`,
          why: 'The chance of each is on its card.',
        }
      }
      onNext={() => dispatch({ type: 'next' })}
      onStart={onStart}
      onLeave={onLeave}
    >
      <div className="mt-5 sm:mt-8" data-testid="lh-stage">
        <Cards state={state} dispatch={dispatch} />
      </div>
      <Actions state={state} dispatch={dispatch} />
    </PracticeFrame>
  );
}

const chance = (e: { num: number; den: number }) => {
  const f = shortFraction(e);
  return f ? `${percent(e)} (${f})` : percent(e);
};

function Advice({ r }: { r: RunReview }) {
  const { right, wrong, skipped, timedOut } = r.tally;
  const swapped = r.swaps.reduce((a, b) => a + b, 0);
  const close = (r.swaps[0] ?? 0) + (r.swaps[1] ?? 0);
  const lines: string[] = [];
  if (swapped > 0) {
    const parts = SWAP_BANDS.flatMap((b, i) => {
      const n = r.swaps[i] ?? 0;
      return n ? [`${n === 1 ? 'once' : `${n} times`} ${b.label}`] : [];
    });
    const wide = swapped - close;
    lines.push(
      `You put the less likely event higher ${swapped === 1 ? 'once' : `${swapped} times`}: ${parts.join(', ')}. ${
        wide > 0
          ? 'A gap of 5 points or more shows up in a rough estimate: put a number on each chance before ranking, and check the event is the one you think (at least or exactly, with or without replacement).'
          : 'Those are close calls: estimate both to the nearest point or two, not just which feels bigger.'
      }`,
    );
  }
  if (wrong > right)
    lines.push(
      `More wrong than right costs you: a blind order is right one time in six, worth ${signed(GUESS_BLIND)} a point on average, so skip what you cannot judge. Knowing the most likely for sure and guessing the other two is an even bet (${signed(GUESS_KNOWING_TOP, 0)} on average), no worse than a skip; with less than that, skip.`,
    );
  else if (skipped + timedOut > right && wrong <= 1)
    lines.push(
      `You passed on many and rarely got one wrong: you can afford to guess more. Once you are sure of the most likely, the rest is an even bet that costs nothing on average; a blind guess is ${signed(GUESS_BLIND)}.`,
    );
  if (timedOut >= 3)
    lines.push(
      'Several ran out of time. Rank as soon as you are sure; a skip scores the same as the clock and saves the wait.',
    );
  if (lines.length === 0)
    lines.push(
      right === r.questions.length
        ? 'A clean run. Try the tight mode, where neighbouring chances are a point or two apart.'
        : 'Solid judgement. Learn the anchors below so the common comparisons cost no time.',
    );
  return (
    <div className="space-y-2 text-fg-muted" data-testid="lh-advice">
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
    </div>
  );
}

function Review({ result }: { mode: string; result: LikelihoodResult }) {
  const r = reviewOf(result);
  const missed = r.questions.filter((q) => !q.correct);
  const anchors = anchorFigures();
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            { label: 'Score', value: r.score, note: 'right less wrong' },
            { label: 'Right', value: r.tally.right, tone: 'ok' },
            { label: 'Wrong', value: r.tally.wrong, tone: 'bad' },
            {
              label: 'Passed',
              value: r.tally.skipped + r.tally.timedOut,
              note: `${r.tally.skipped} skipped, ${r.tally.timedOut} timed out`,
            },
          ]}
        />
      </div>
      <ReviewSection title="What to work on">
        <Advice r={r} />
        <p className="mt-3 text-xs font-medium text-fg-muted">Worth knowing by heart</p>
        <ul className="mt-1 space-y-0.5" data-testid="lh-anchors">
          {anchors.map((a) => (
            <li key={a.label} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0">{a.label}</span>
              <span className="shrink-0 text-fg-muted tabular">
                {chance({ num: Number(a.p.num), den: Number(a.p.den) })}
              </span>
            </li>
          ))}
        </ul>
      </ReviewSection>
      {missed.length > 0 && (
        <ReviewSection title="Not ranked right">
          <FoldList items={missed} className="divide-y divide-border" testId="lh-missed">
            {({ index, q, right }) => (
              <li key={index} className="space-y-1.5 py-3 first:pt-1">
                <p className="text-xs text-fg-muted">
                  Question {index + 1} ·{' '}
                  {Array.isArray(q.answer)
                    ? `you said ${orderText(q.answer)}, the order was ${orderText(right)}`
                    : `${q.answer === 'skipped' ? 'skipped' : 'timed out'}, the order was ${orderText(right)}`}
                </p>
                <ol className="space-y-1">
                  {right.map((i, place) => {
                    const e = q.events[i];
                    if (!e) return null;
                    return (
                      <li key={i} className="flex items-baseline gap-2">
                        <span className="w-4 shrink-0 text-xs text-fg-subtle tabular">
                          {place + 1}
                        </span>
                        <span className="w-4 shrink-0 font-mono text-xs font-semibold text-fg-muted">
                          {LETTERS[i]}
                        </span>
                        <span className="min-w-0 flex-1">{e.text}</span>
                        <span className="shrink-0 text-xs text-fg-muted tabular">{chance(e)}</span>
                      </li>
                    );
                  })}
                </ol>
              </li>
            )}
          </FoldList>
        </ReviewSection>
      )}
    </>
  );
}

export default defineMinigameModule<LikelihoodResult>({
  spec: likelihood,
  Play,
  Review,
  Practice,
  summarize(result) {
    const r = reviewOf(result);
    return `${r.tally.right} right, ${r.tally.wrong} wrong of ${result.questions.length}`;
  },
  rules: (mode) => [
    `Three events are described; rank them from most to least likely. You have ${
      likelihoodQuestionMs(mode) / 1000
    } seconds a question, 15 questions.`,
    'Tap the cards in order, or press A, B, C; the third fills itself in. Tap a ranked card to undo it, then Submit.',
    mode === 'tight'
      ? 'Neighbouring chances are only 1 to 4 points apart.'
      : 'The three chances are at least 3 points apart.',
    'Exactly the right order scores 1, any other order costs 1, a skip or running out of time scores 0.',
  ],
});
