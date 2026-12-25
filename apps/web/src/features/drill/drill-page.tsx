'use client';
import type { DrillCategory, DrillConfig } from '@ipp/contracts';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { randomSeed } from '@/features/minigames/shell/logic';
import { BackToGames, PAGE } from '@/features/minigames/shell/page';
import { BackToSetup, PastRun } from '@/features/minigames/shell/past-run';
import { useRunGuard } from '@/features/minigames/shell/run-guard';
import { closePastRun, usePastRun } from '@/features/minigames/shell/run-link';
import { UnsavedRuns, useRunSaver } from '@/features/minigames/shell/run-saver';
import { api } from '@/lib/api';
import { qk } from '@/lib/queries';
import { DRILL_HREF } from '@/lib/track';
import { DrillHistoryPanel } from './history';
import { bestFor, parseSeed, type RunState, recordRequest, worthRecording } from './logic';
import { DrillResults, type FinishedRun, PastDrillRun } from './results';
import { DrillRunScreen } from './run';
import { DrillSetup } from './setup';
import { loadDrillSetup, saveDrillSetup } from './storage';

type Phase =
  | { name: 'setup' }
  | { name: 'run'; id: number; config: DrillConfig; seed: number; aside: boolean }
  /** `aside`: a run on one category, which leaves the setup as it was. */
  | { name: 'results'; id: number; run: FinishedRun; aside: boolean };

export function DrillPage() {
  const urlSeed = parseSeed(useSearchParams().get('seed'));
  const [config, setConfig] = useState<DrillConfig>(loadDrillSetup);
  const [phase, setPhase] = useState<Phase>({ name: 'setup' });
  const runCount = useRef(0);
  const keyboard = useRef<HTMLInputElement>(null);
  const history = useQuery({ queryKey: qk.drillRuns, queryFn: api.drillRuns });
  const saver = useRunSaver();
  const guard = useRunGuard(phase.name === 'run' ? phase.config.durationSec * 1000 : null);
  const pastRun = usePastRun();

  const update = (c: DrillConfig) => {
    setConfig(c);
    saveDrillSetup(c);
  };

  const start = (c: DrillConfig, aside = false) => {
    keyboard.current?.focus({ preventScroll: true });
    const id = runCount.current++;
    const seed = urlSeed !== null ? (urlSeed + id) >>> 0 : randomSeed();
    closePastRun();
    guard.begin();
    window.scrollTo(0, 0);
    setPhase({ name: 'run', id, config: c, seed, aside });
  };
  const drill = (c: DrillConfig) => (category: DrillCategory) =>
    start({ ...c, categories: [category] }, true);

  const finish = (p: Extract<Phase, { name: 'run' }>, s: RunState) => {
    guard.ended();
    if (s.endedBy === 'stop' && s.answers.length === 0 && s.startedAt === null) {
      setPhase({ name: 'setup' });
      return;
    }
    const run: FinishedRun = {
      config: p.config,
      answers: s.answers,
      elapsedMs: s.elapsedMs,
      endedBy: s.endedBy ?? 'time',
    };
    setPhase({ name: 'results', id: p.id, run, aside: p.aside });
    if (worthRecording(run.answers))
      saver.save({
        kind: 'drill',
        body: recordRequest(run.config, run.answers, run.elapsedMs),
      });
  };

  return (
    <>
      <input
        ref={keyboard}
        tabIndex={-1}
        aria-hidden
        inputMode="decimal"
        className="pointer-events-none fixed top-0 left-0 size-px opacity-0"
      />
      {phase.name === 'run' ? (
        guard.guarded(
          <DrillRunScreen
            key={phase.id}
            config={phase.config}
            seed={phase.seed}
            onOver={(s) => finish(phase, s)}
          />,
        )
      ) : phase.name === 'results' ? (
        <div className={PAGE}>
          <BackToGames />
          <h1 className="mt-2 text-xl font-semibold tracking-tight">Mental math</h1>
          <div className="mt-5">
            <DrillResults
              key={phase.id}
              run={phase.run}
              saver={worthRecording(phase.run.answers) ? saver : null}
              bestScore={
                history.data
                  ? (bestFor(
                      history.data.bests,
                      phase.run.config.durationSec,
                      phase.run.config.level,
                    )?.score ?? null)
                  : null
              }
              onPlayAgain={() => start(phase.run.config, phase.aside)}
              onDrill={drill(phase.run.config)}
              onChangeSetup={() => {
                if (!phase.aside) setConfig(phase.run.config);
                setPhase({ name: 'setup' });
              }}
            />
          </div>
        </div>
      ) : pastRun ? (
        <div className={PAGE}>
          <BackToSetup href={DRILL_HREF}>Mental math</BackToSetup>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">Mental math</h1>
          <div className="mt-5">
            <PastRun id={pastRun} history={history}>
              {(run) => (
                <PastDrillRun
                  key={run.id}
                  run={run}
                  onPlay={() => start(run.config)}
                  onDrill={drill(run.config)}
                />
              )}
            </PastRun>
          </div>
        </div>
      ) : (
        <div className={PAGE}>
          <BackToGames />
          <h1 className="mt-2 text-xl font-semibold tracking-tight">Mental math</h1>
          <p className="mt-1 max-w-2xl text-sm text-fg-muted">
            A right answer scores a point and a wrong one loses a point.
          </p>
          <UnsavedRuns saver={saver} className="mt-3" />
          <div className="mt-6 grid items-start gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <DrillSetup
              config={config}
              onChange={update}
              onStart={() => start(config)}
              history={history}
            />
            <DrillHistoryPanel history={history} config={config} />
          </div>
        </div>
      )}
    </>
  );
}
