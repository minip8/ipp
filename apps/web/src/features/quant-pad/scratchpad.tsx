'use client';
import { YDOC } from '@ipp/contracts';
import { NotebookPenIcon, PenToolIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NotesEditor } from '@/features/pad/notes';
import { usePad } from '@/features/pad/session';
import { Whiteboard } from '@/features/pad/whiteboard';
import { cn } from '@/lib/utils';

type Tab = 'scratch' | 'board';

/** The tabs someone else has worked in since they were last on the screen. */
function useUnseenWork(showing: Tab | null): Record<Tab, boolean> {
  const { collab, synced } = usePad();
  const [unseen, setUnseen] = useState<Record<Tab, boolean>>({ scratch: false, board: false });
  const now = useRef(showing);
  now.current = showing;
  // Once it has caught up: what was there before is not news.
  const doc = synced ? collab?.doc : undefined;
  useEffect(() => {
    if (!doc) return;
    const mark = (tab: Tab) => (e: { transaction: { local: boolean } }) => {
      if (!e.transaction.local && now.current !== tab)
        setUnseen((u) => (u[tab] ? u : { ...u, [tab]: true }));
    };
    const [scratch, board] = [mark('scratch'), mark('board')];
    const notes = doc.getText(YDOC.notes);
    const drawing = doc.getMap(YDOC.drawing);
    notes.observe(scratch);
    drawing.observe(board);
    return () => {
      notes.unobserve(scratch);
      drawing.unobserve(board);
    };
  }, [doc]);
  useEffect(() => {
    if (showing) setUnseen((u) => (u[showing] ? { ...u, [showing]: false } : u));
  }, [showing]);
  return unseen;
}

function UnseenDot({ testId }: { testId: string }) {
  return (
    <span className="size-2 rounded-full bg-accent" data-testid={testId}>
      <span className="sr-only">new work</span>
    </span>
  );
}

export function Scratchpad({
  className,
  shown,
  onUnseen,
}: {
  className?: string;
  /** It is on the screen (on a phone it is one of three panes). */
  shown: boolean;
  onUnseen: (unseen: boolean) => void;
}) {
  const { readOnly } = usePad();
  const [tab, setTab] = useState<Tab>('scratch');
  // Kept from its first use on, with its zoom, tool and undo history.
  const [boardOpened, setBoardOpened] = useState(false);
  const unseen = useUnseenWork(shown ? tab : null);
  const any = unseen.scratch || unseen.board;
  useEffect(() => onUnseen(any), [any, onUnseen]);
  return (
    <Tabs
      value={tab}
      onValueChange={(v) => {
        setTab(v as Tab);
        if (v === 'board') setBoardOpened(true);
      }}
      className={cn('flex h-full flex-col bg-surface', className)}
    >
      <TabsList
        aria-label="Working space"
        className="h-9 shrink-0 border-b border-border px-2 max-lg:h-10"
      >
        <TabsTrigger value="scratch">
          <NotebookPenIcon /> Scratchpad
          {unseen.scratch && <UnseenDot testId="scratch-unseen" />}
        </TabsTrigger>
        <TabsTrigger value="board">
          <PenToolIcon /> Whiteboard
          {unseen.board && <UnseenDot testId="board-unseen" />}
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="scratch"
        className="min-h-0 flex-1 bg-editor focus-visible:outline-none"
        forceMount
        hidden={tab !== 'scratch'}
      >
        <NotesEditor
          id="quant-scratchpad"
          label="Scratchpad"
          placeholder={
            readOnly
              ? 'Nothing was written here.'
              : 'Work it out here: set-ups, sums, a quick table.\n\nThe interviewer reads this as you go, everyone in the pad sees it, and it is kept in the report.'
          }
          className="px-5 py-4 text-[14px] leading-6 max-lg:px-4"
        />
      </TabsContent>
      <TabsContent
        value="board"
        className="relative min-h-0 flex-1 focus-visible:outline-none"
        forceMount
        hidden={tab !== 'board'}
      >
        <div className="absolute inset-0">
          {boardOpened && <Whiteboard active={tab === 'board'} />}
        </div>
      </TabsContent>
    </Tabs>
  );
}
