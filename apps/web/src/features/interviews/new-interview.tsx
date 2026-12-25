'use client';
import type { Track } from '@ipp/contracts';
import dynamic from 'next/dynamic';
import { useRef } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { InterviewBuilder } from '@/features/interview-builder/interview-builder';
import { HostSetup } from '@/features/new/host-setup';
import { KindSwitch, useInterviewMode } from './kind-switch';

/**
 * Setting up a quant room: its own chunk (it typesets math, so KaTeX loads with it and never with
 * the builder).
 */
const QuantRoomSetup = dynamic(
  () => import('@/features/quant-room/setup').then((m) => m.QuantRoomSetup),
  { ssr: false, loading: () => <Skeleton className="h-[560px] w-full" /> },
);

export function NewInterview({ track }: { track: Track }) {
  const [mode, setMode] = useInterviewMode();
  const top = useRef<HTMLDivElement>(null);
  // Before the change: what comes after may still be loading, and too short to scroll to a place in.
  const change = (next: typeof mode) => {
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView();
    setMode(next);
  };
  const header = <KindSwitch value={mode} onValueChange={change} />;
  return (
    <div ref={top} className="scroll-mt-20">
      {/* Below lg the setup panel comes last and hides its `header`. */}
      <KindSwitch value={mode} onValueChange={change} className="mb-5 lg:hidden" />
      {mode === 'practice' ? (
        <section aria-labelledby="new-interview-heading">
          <h2 id="new-interview-heading" className="sr-only">
            New interview
          </h2>
          <InterviewBuilder track={track} header={header} />
        </section>
      ) : track === 'software' ? (
        <HostSetup header={header} />
      ) : (
        <section aria-labelledby="new-interview-heading">
          <h2 id="new-interview-heading" className="sr-only">
            Host a quant interview
          </h2>
          <QuantRoomSetup header={header} track="quant" />
        </section>
      )}
    </div>
  );
}
