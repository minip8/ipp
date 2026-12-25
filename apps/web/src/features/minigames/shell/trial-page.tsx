'use client';
import { ARITHMETIC_SPRINT_TRIAL } from '@ipp/contracts';
import { ArrowRightIcon, PlayIcon, RotateCwIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useMe } from '@/lib/queries';
import { gameHref } from '@/lib/track';
import sprint from '../arithmetic-sprint/game';
import { randomSeed } from './logic';
import { PAGE } from './page';
import { RunReport } from './run-report';

const MODE = ARITHMETIC_SPRINT_TRIAL;
const GAME = 'arithmetic-sprint';

type Phase =
  | { name: 'setup' }
  | { name: 'run'; id: number; seed: number }
  | { name: 'results'; id: number; result: unknown };

/** One game for anyone, on a public page: nothing of it is sent or kept. */
export function TrialPage() {
  const me = useMe().data;
  const member = !!me && !me.guest;
  const [phase, setPhase] = useState<Phase>({ name: 'setup' });

  const start = (id: number) => {
    window.scrollTo(0, 0);
    setPhase({ name: 'run', id, seed: randomSeed() });
  };

  if (phase.name === 'run')
    return (
      <sprint.Play
        key={phase.id}
        mode={MODE}
        seed={phase.seed}
        onOver={(result) => {
          window.scrollTo(0, 0);
          setPhase(result === null ? { name: 'setup' } : { name: 'results', id: phase.id, result });
        }}
      />
    );

  return (
    <div className={PAGE}>
      <h1 className="text-xl font-semibold tracking-tight">A one-minute arithmetic test</h1>
      {phase.name === 'results' ? (
        <RunReport
          game={GAME}
          mode={MODE}
          modeName="One minute"
          result={phase.result}
          Review={sprint.Review}
          actions={
            <>
              <Button asChild variant="primary" size="lg">
                <Link href={member ? gameHref(GAME) : '/sign-up'}>
                  {member ? 'Play the full test' : 'Create an account to keep your scores'}
                  <ArrowRightIcon />
                </Link>
              </Button>
              <Button variant="secondary" size="lg" onClick={() => start(phase.id + 1)}>
                <RotateCwIcon />
                Play again
              </Button>
            </>
          }
        >
          <p className="text-sm text-fg-muted">
            This run is not saved. The full tests take five to eight minutes, and there are more
            games for memory, attention, planning and risk.
          </p>
        </RunReport>
      ) : (
        <Card className="mt-5 max-w-3xl">
          <div className="space-y-2 p-4 sm:p-5">
            <h2 className="text-sm font-medium">How it works</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted marker:text-fg-subtle">
              {sprint.rules(MODE).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div className="border-t border-border p-4 sm:px-5">
            <Button variant="primary" size="lg" className="max-sm:w-full" onClick={() => start(0)}>
              <PlayIcon />
              Start
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
