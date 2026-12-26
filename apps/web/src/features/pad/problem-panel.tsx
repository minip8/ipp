'use client';
import {
  ArrowLeftRightIcon,
  BookOpenCheckIcon,
  FileIcon,
  FileTextIcon,
  NotebookPenIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { SourceLink } from '@/components/source-link';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProblemBadges, ProblemStatement } from '@/features/problem/statement';
import { HostGuide } from '@/features/room/host-tools';
import { problemHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { NotesEditor } from './notes';
import { usePad } from './session';

function ChangeProblemButton({ onClick, label }: { onClick?: () => void; label: string }) {
  const { isHost, readOnly } = usePad();
  if (!isHost || readOnly || !onClick) return null;
  return (
    <Button size="xs" variant="secondary" onClick={onClick} data-testid="change-problem">
      <ArrowLeftRightIcon /> {label}
    </Button>
  );
}

function BlankProblem({ onChangeProblem }: { onChangeProblem?: () => void }) {
  const { isHost } = usePad();
  return (
    <div className="space-y-3 px-4 py-4">
      <div className="flex items-start gap-2">
        <FileIcon className="mt-1 size-4 shrink-0 text-fg-subtle" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight">Blank editor</h2>
          <p className="mt-1 text-sm text-fg-muted">
            {isHost
              ? 'This room has no library problem. Give the task in the chat or the shared notes. Run executes the file as a program; there are no tests.'
              : 'Your interviewer will give you the task. Run executes the file as a program and shows what it prints.'}
          </p>
        </div>
      </div>
      <ChangeProblemButton onClick={onChangeProblem} label="Choose a problem" />
    </div>
  );
}

function ProblemTab({ onChangeProblem }: { onChangeProblem?: () => void }) {
  const { state, me, readOnly, isRoom, isHost } = usePad();
  const { problem } = state;
  if (!problem) return <BlankProblem onChangeProblem={onChangeProblem} />;
  return (
    <div className="space-y-5 px-4 py-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">
            {readOnly && !me.guest ? (
              <SourceLink href={problemHref(problem.slug)}>{problem.title}</SourceLink>
            ) : (
              problem.title
            )}
          </h2>
          <ChangeProblemButton onClick={onChangeProblem} label="Change" />
        </div>
        <ProblemBadges problem={problem} hints={!isRoom || isHost || readOnly} className="mt-1.5" />
      </div>
      <ProblemStatement problem={problem} />
    </div>
  );
}

function NotesTab() {
  return (
    <NotesEditor
      id="pad-notes"
      label="Scratch notes"
      placeholder={
        'Scratch space for your approach, edge cases and complexity.\n\nNotes are shared with everyone in this pad and kept in the report.'
      }
    />
  );
}

export function ProblemPanel({
  className,
  onChangeProblem,
}: {
  className?: string;
  onChangeProblem?: () => void;
}) {
  const { isHost, isRoom, state } = usePad();
  const [tab, setTab] = useState('problem');
  const slug = state.pad.problemSlug;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a candidate is shown each new problem
  useEffect(() => {
    if (!isHost) setTab('problem');
  }, [slug, isHost]);
  return (
    <Tabs
      value={tab}
      onValueChange={setTab}
      className={cn('flex h-full flex-col bg-surface', className)}
    >
      <TabsList aria-label="Problem panel" className="h-9 shrink-0 border-b border-border px-2">
        <TabsTrigger value="problem">
          <FileTextIcon /> Problem
        </TabsTrigger>
        <TabsTrigger value="notes">
          <NotebookPenIcon /> {isRoom ? 'Shared notes' : 'Notes'}
        </TabsTrigger>
        {isHost && (
          <TabsTrigger value="guide">
            <BookOpenCheckIcon /> Guide
          </TabsTrigger>
        )}
      </TabsList>
      <TabsContent
        value="problem"
        className="stable-gutter min-h-0 flex-1 overflow-y-auto focus-visible:outline-none"
      >
        <ProblemTab onChangeProblem={onChangeProblem} />
      </TabsContent>
      {isHost && (
        <TabsContent
          value="guide"
          className="stable-gutter min-h-0 flex-1 overflow-y-auto focus-visible:outline-none"
        >
          <HostGuide />
        </TabsContent>
      )}
      <TabsContent
        value="notes"
        className="min-h-0 flex-1 focus-visible:outline-none"
        forceMount
        hidden={tab !== 'notes'}
      >
        <NotesTab />
      </TabsContent>
    </Tabs>
  );
}
