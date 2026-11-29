'use client';
/**
 * Task switching: the play screen and the review. The stage has a fixed height (the cue and the
 * digit, or the two panels), the mark of the last answer has its own line, and the two answer
 * buttons stay where they are, their words following the cue; in the blank between trials the
 * stage empties. Answers come from the arrow keys (or F and J) or the buttons.
 */
import { TASK_SWITCH_DURATION_MS, type TaskSwitchResult, taskSwitch } from '@ipp/contracts';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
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
  cue,
  cues,
  currentTrial,
  type DualStim,
  type Group,
  initRun,
  labels,
  nextEventAt,
  percent,
  resultOf,
  runReducer,
  type Side,
  scoreOf,
  summarize,
  type Task,
  type Trial,
  taskNames,
} from './logic';

const KEYS: Record<string, Side> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  f: 'left',
  F: 'left',
  j: 'right',
  J: 'right',
};

function Arrows({ row, label }: { row: string; label: string }) {
  return (
    <span
      role="img"
      aria-label={`${label}: ${[...row].map((c) => (c === 'L' ? 'left' : 'right')).join(' ')}`}
      className="flex gap-1.5"
    >
      {[...row].map((c, i) => {
        const Icon = c === 'L' ? ArrowLeftIcon : ArrowRightIcon;
        // biome-ignore lint/suspicious/noArrayIndexKey: a row's arrows never reorder
        return <Icon key={i} className="size-7 sm:size-8" strokeWidth={2.5} aria-hidden />;
      })}
    </span>
  );
}

/** One of the two panels of `dual`: its question, and its content while a trial is up. */
function Panel({
  task,
  question,
  active,
  stim,
}: {
  task: Task;
  question: string;
  active: boolean;
  stim: DualStim | null;
}) {
  return (
    <div
      data-testid={`ts-panel-${task}`}
      data-active={active || undefined}
      className={cn(
        'flex h-[7.5rem] flex-col items-center justify-center gap-2 rounded-lg border-2 px-4 transition-opacity motion-reduce:transition-none sm:h-32',
        active ? 'border-accent bg-accent-soft/30' : 'border-border bg-surface',
        stim && !active && 'opacity-45',
      )}
    >
      <p
        className={cn(
          'h-6 text-base font-medium',
          active ? 'text-accent-text' : 'text-fg-muted',
          !stim && 'invisible',
        )}
      >
        {question}
      </p>
      <div className="flex h-14 items-center justify-center">
        {stim &&
          (task === 0 ? (
            <p className="text-4xl font-semibold tabular" data-testid="ts-sum">
              {stim.a} + {stim.b}
            </p>
          ) : (
            <div className="flex flex-col items-center gap-1" data-testid="ts-rows">
              <Arrows row={stim.top} label="First row" />
              <Arrows row={stim.bottom} label="Second row" />
            </div>
          ))}
      </div>
    </div>
  );
}

function Stage({ mode, trial }: { mode: string; trial: Trial | null }) {
  if (mode === 'dual') {
    const stim = trial?.stim.kind === 'dual' ? trial.stim : null;
    const questions = cues('dual');
    return (
      <div className="space-y-3" data-testid="ts-stage">
        {([0, 1] as const).map((task) => (
          <Panel
            key={task}
            task={task}
            question={questions[task]}
            active={!!trial && trial.task === task}
            stim={stim}
          />
        ))}
      </div>
    );
  }
  const digit = trial?.stim.kind === 'digit' ? trial.stim.digit : null;
  return (
    <div
      className="flex h-[15.75rem] flex-col items-center justify-center text-center sm:h-[16.75rem]"
      data-testid="ts-stage"
    >
      <p className="h-8 text-xl font-semibold text-accent-text" data-testid="ts-cue">
        {trial ? cue(mode, trial.task) : ''}
      </p>
      <p
        className="mt-3 h-28 text-[6.5rem] leading-none font-semibold tracking-tight tabular"
        data-testid="ts-digit"
      >
        {digit}
      </p>
    </div>
  );
}

function Play({ mode, seed, onOver }: PlayProps<TaskSwitchResult>) {
  const [state, dispatch] = useReducer(runReducer, null, () => initRun(mode, seed, now()));
  useTicker(useCallback((t: number) => dispatch({ type: 'tick', now: t }), []));

  // The ticker keeps the clock; a timer at the next due moment puts each trial up on time.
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

  const answer = (side: Side) => dispatch({ type: 'answer', side, now: now() });
  useGameKeys((key) => {
    const side = KEYS[key];
    if (!side) return false;
    answer(side);
    return true;
  });

  const trial = currentTrial(state);
  // The buttons keep the last cue's words through the blank (hidden), so nothing reflows.
  const shownTask = (trial ?? state.deck[state.index])?.task ?? 0;
  const [left, right] = labels(mode, shownTask);
  const mark = state.mark;

  return (
    <PlayFrame
      title={taskSwitch.title}
      clock={{ remainingMs: state.second * 1000, totalMs: TASK_SWITCH_DURATION_MS }}
      status={state.phase === 'countdown' ? undefined : `Trial ${state.index + 1}`}
      score={scoreOf(state)}
      onStop={() => dispatch({ type: 'stop' })}
    >
      <div className="mt-6 sm:mt-10">
        {state.phase === 'countdown' ? (
          <Countdown digit={state.frame} className="h-[15.75rem] sm:h-[16.75rem]" />
        ) : (
          <Stage mode={mode} trial={trial} />
        )}
      </div>
      <div className="mt-3 flex h-6 items-center justify-center" data-testid="ts-mark-line">
        {mark && (
          <Mark outcome={mark.out === 'r' ? 'right' : 'wrong'}>
            {mark.out === 'r' ? 'Right' : mark.out === 'w' ? 'Wrong' : 'Too slow'}
          </Mark>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {(
          [
            ['left', left, 'ArrowLeft'],
            ['right', right, 'ArrowRight'],
          ] as const
        ).map(([side, word, key]) => (
          <ChoiceButton
            key={side}
            keys={key === 'ArrowLeft' ? '←' : '→'}
            className="h-16 text-lg"
            disabled={!trial}
            onClick={() => answer(side)}
            data-testid={`ts-${side}`}
            aria-label={trial ? word : side === 'left' ? 'Left answer' : 'Right answer'}
          >
            <span className={cn(!trial && 'invisible')}>{word}</span>
          </ChoiceButton>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-fg-subtle max-sm:hidden">
        Left and right arrow keys, or F and J
      </p>
      <LiveRegion>
        {trial
          ? trial.stim.kind === 'digit'
            ? `${cue(mode, trial.task)} ${trial.stim.digit}`
            : `${cue(mode, trial.task)} ${trial.task === 0 ? `${trial.stim.a} plus ${trial.stim.b}` : 'Compare the rows of arrows.'}`
          : ''}
      </LiveRegion>
    </PlayFrame>
  );
}

const ms = (x: number | null) => (x === null ? '–' : `${x} ms`);

function GroupRow({ name, g }: { name: string; g: Group }) {
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-1.5 pr-2 text-left font-normal text-fg-muted">
        {name}
      </th>
      <td className="py-1.5 text-right">{g.n}</td>
      <td className="py-1.5 text-right">{percent(g.accuracy)}</td>
      <td className="py-1.5 text-right">{g.wrong}</td>
      <td className="py-1.5 text-right">{g.timeouts}</td>
      <td className="py-1.5 text-right">{ms(g.meanMs)}</td>
    </tr>
  );
}

function Review({ mode, result }: { mode: string; result: TaskSwitchResult }) {
  const s = summarize(result);
  const names = taskNames(mode);
  return (
    <>
      <div className="p-4 sm:p-5">
        <ReviewStats
          stats={[
            {
              label: 'Accuracy',
              value: percent(s.all.accuracy),
              note: `${s.all.right} of ${s.all.n} right`,
            },
            { label: 'Repeat trials', value: ms(s.repeat.meanMs), note: 'mean, right answers' },
            { label: 'Switch trials', value: ms(s.switch.meanMs), note: 'mean, right answers' },
            {
              label: 'Switch cost',
              value: s.switchCost === null ? '–' : `${s.switchCost} ms`,
              note: 'slower on a switch',
            },
          ]}
        />
      </div>
      <ReviewSection title="Switch and repeat trials">
        <table className="w-full text-sm tabular" data-testid="ts-groups">
          <thead>
            <tr className="text-xs text-fg-muted">
              <th className="pb-1 text-left font-normal">
                <span className="sr-only">Kind</span>
              </th>
              <th className="pb-1 text-right font-normal">Trials</th>
              <th className="pb-1 text-right font-normal">Right</th>
              <th className="pb-1 text-right font-normal">Wrong</th>
              <th className="pb-1 text-right font-normal">Too slow</th>
              <th className="pb-1 text-right font-normal">Time</th>
            </tr>
          </thead>
          <tbody>
            <GroupRow name="Repeat" g={s.repeat} />
            <GroupRow name="Switch" g={s.switch} />
            <GroupRow name={names[0]} g={s.byTask[0]} />
            <GroupRow name={names[1]} g={s.byTask[1]} />
          </tbody>
        </table>
        <p className="mt-2 text-xs text-fg-muted">
          The first trial is neither a switch nor a repeat. Times are of right answers.
        </p>
      </ReviewSection>
      <ReviewSection title="What to work on">
        <div className="space-y-2 text-fg-muted" data-testid="ts-advice">
          {advice(s).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </ReviewSection>
    </>
  );
}

export default defineMinigameModule<TaskSwitchResult>({
  spec: taskSwitch,
  Play,
  Review,
  summarize(result) {
    const s = summarize(result);
    return `${s.all.right} of ${s.all.n} right · switch cost ${ms(s.switchCost)}`;
  },
  rules: (mode) => [
    mode === 'dual'
      ? 'Two panels: a sum (is it even?) and two rows of arrows (do they match?). Both change on every trial; answer only the highlighted one, No or Yes.'
      : 'A digit appears under a question: odd or even, or low or high (below or above 5). The question changes often, so read it every time.',
    'Answer with the left and right arrow keys (or F and J), or the buttons. Each trial gives you 3 seconds.',
    'A right answer scores 1; a wrong one, or none in time, costs 1. You have 90 seconds.',
  ],
});
