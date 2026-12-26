'use client';
/**
 * A quant pad: a live round of quant questions with the AI interviewer. No editor and no runs:
 * the question on one side, the conversation in the middle, the scratchpad (and the whiteboard)
 * on the other. Loaded with `next/dynamic` from the pad page, so its math (KaTeX) never loads
 * with a coding pad, and Monaco never loads here.
 *
 * A quant room is the same frame with people instead of the AI: the chat is the room's,
 * and the host gets their desk (the open question's answer, hints and verdict, the queue, the
 * bank) in place of the question panel, plus their notes and the AI second opinion beside the
 * chat. The candidate sees the question panel, without a clock.
 */
import { HelpCircleIcon, MessagesSquareIcon, NotebookPenIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Group, Panel, useDefaultLayout } from 'react-resizable-panels';
import { settledMath } from '@/components/math-guard';
import { MathMarkdown } from '@/components/math-markdown';
import { type ChatHandle, ChatPanel } from '@/features/pad/chat-panel';
import { ClockNews } from '@/features/pad/clock-news';
import { EndDialog, ShareDialog } from '@/features/pad/dialogs';
import { incomingMessages } from '@/features/pad/layout';
import { EndedBanner, ResizeHandle } from '@/features/pad/pad-chrome';
import { PaneTabs } from '@/features/pad/pane-tabs';
import { usePad } from '@/features/pad/session';
import { useShortcuts } from '@/features/pad/shortcuts';
import { useSidePanel } from '@/features/pad/side-panels';
import { useStage } from '@/features/pad/stage';
import { TopBar } from '@/features/pad/top-bar';
import { useBlurTelemetry } from '@/features/pad/use-blur-telemetry';
import { PortalSlot, useIsDesktop, useKeyboardBox, usePortalNode } from '@/features/pad/use-layout';
import { HostEndDialog } from '@/features/quant-room/end-dialog';
import { HostDesk } from '@/features/quant-room/host-desk';
import { HostRoomProvider } from '@/features/quant-room/host-room';
import { QuantSecondOpinionPanel } from '@/features/quant-room/second-opinion';
import { RoomAnnouncements } from '@/features/room/announcements';
import type { NotesHandle } from '@/features/room/host-tools';
import { InviteBanner } from '@/features/room/invite-banner';
import { RoomChat } from '@/features/room/room-chat';
import { RoomSidePanel } from '@/features/room/side-panel';
import { cn } from '@/lib/utils';
import { KeyNote } from './key-note';
import {
  clearQuantUnread,
  currentQuestion,
  gameMoves,
  NO_QUANT_UNREAD,
  noteQuantActivity,
  QUANT_PANES,
  type QuantPane,
  type QuantUnread,
} from './logic';
import { QuestionPanel, QuestionStrip } from './question-panel';
import { Scratchpad } from './scratchpad';

const storage = typeof window === 'undefined' ? undefined : window.localStorage;

const QUICK_REPLIES = [
  { label: 'Hint', text: 'Could I have a hint?' },
  { label: 'Move on', text: 'I’d like to move on to the next question.' },
];

const ROOM_CHAT_EMPTY = {
  host: 'Everyone in the room sees what is written here, and the questions you ask. Your desk, notes and the AI second opinion stay with you.',
  candidate:
    'Say hello, ask your interviewer anything, and think out loud here. Everyone in the room sees what you write.',
};

export function QuantWorkspace() {
  const pad = usePad();
  const { state, endPad, isRoom, isHost } = pad;
  const router = useRouter();
  const chatRef = useRef<ChatHandle>(null);
  const notesRef = useRef<NotesHandle>(null);
  const [dialog, setDialog] = useState<null | 'end' | 'share'>(null);
  const [ending, setEnding] = useState(false);
  const scratchPanel = useSidePanel();

  const desktop = useIsDesktop();
  const compact = !desktop;
  const keyboard = useKeyboardBox(compact);
  const [pane, setPaneState] = useState<QuantPane>(isHost ? 'question' : 'chat');
  const paneRef = useRef(pane);
  paneRef.current = pane;
  const [unread, setUnread] = useState<QuantUnread>(NO_QUANT_UNREAD);
  const [scratchUnseen, setScratchUnseen] = useState(false);
  const setPane = (p: QuantPane) => {
    setPaneState(p);
    setUnread((u) => clearQuantUnread(u, p));
  };
  const nodeClass = 'relative h-full w-full overflow-hidden';
  const questionNode = usePortalNode(nodeClass);
  const scratchNode = usePortalNode(nodeClass);
  const chatNode = usePortalNode(nodeClass);

  const seenMessages = useRef(state.messages.length);
  const seenQuestions = useRef(state.round?.questions.length ?? 0);
  const posed = state.round?.questions.length ?? 0;
  const moves = gameMoves(state.round);
  const seenMoves = useRef(moves);
  useEffect(() => {
    const messages = incomingMessages(state.messages, seenMessages.current, state.me);
    seenMessages.current = state.messages.length;
    const newQuestion = posed > seenQuestions.current || moves > seenMoves.current;
    seenQuestions.current = posed;
    seenMoves.current = moves;
    if (!compact) return;
    setUnread((u) => noteQuantActivity(u, paneRef.current, { messages, newQuestion }));
  }, [state.messages, state.me, posed, moves, compact]);

  const layoutId = isHost ? 'ipp-quant-host' : 'ipp-quant-main';
  const mainLayout = useDefaultLayout({
    id: layoutId,
    storage,
    panelIds: ['question', 'chat', 'scratch'],
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: setPane only calls state setters
  const focusChat = useCallback(() => {
    if (compact) setPane('chat');
    requestAnimationFrame(() => chatRef.current?.focus());
  }, [compact]);
  useShortcuts({
    focusChat,
    toggleMic: () => chatRef.current?.toggleMic(),
  });

  useBlurTelemetry();

  const stage = useStage();
  const toReport = () => router.push(`/pads/${state.pad.id}/report`);
  const endNow = async () => {
    setEnding(true);
    const ok = await endPad();
    setEnding(false);
    if (ok)
      router.push(stage ? `/interviews/${stage.interview.id}` : `/pads/${state.pad.id}/report`);
  };

  const questionContent = isHost ? (
    <HostDesk compact={compact} />
  ) : (
    <QuestionPanel onEnd={() => void endNow()} ending={ending} />
  );
  const scratchContent = (
    <Scratchpad shown={!compact || pane === 'scratch'} onUnseen={setScratchUnseen} />
  );
  const strip = (
    <QuestionStrip onOpen={() => setPane('question')} onEnd={() => void endNow()} ending={ending} />
  );
  const asking = state.round !== null && currentQuestion(state.round) !== null;
  const chatContent = isRoom ? (
    isHost ? (
      <RoomSidePanel
        ref={chatRef}
        review={<QuantSecondOpinionPanel />}
        Text={MathMarkdown}
        empty={ROOM_CHAT_EMPTY}
        notes={notesRef}
      />
    ) : (
      <div className="flex h-full flex-col">
        {compact && strip}
        <div className="min-h-0 flex-1">
          <RoomChat ref={chatRef} Text={MathMarkdown} empty={ROOM_CHAT_EMPTY} />
        </div>
      </div>
    )
  ) : (
    <div className="flex h-full flex-col">
      {compact && strip}
      <div className="min-h-0 flex-1">
        <ChatPanel
          ref={chatRef}
          Text={MathMarkdown}
          streamingText={settledMath}
          lockInterviewer
          keyNote={<KeyNote />}
          quickReplies={asking ? QUICK_REPLIES : undefined}
          placeholder="Think out loud, or give your answer…"
          emptyState={{
            title: 'The interviewer is about to start',
            body: 'It says hello, then the first question appears. Think out loud here as you work; it reads your scratchpad too.',
          }}
        />
      </div>
    </div>
  );
  const nodes: Record<QuantPane, HTMLDivElement | null> = {
    question: questionNode,
    scratch: scratchNode,
    chat: chatNode,
  };

  const end = {
    open: dialog === 'end',
    onOpenChange: (o: boolean) => setDialog(o ? 'end' : null),
    onEnded: toReport,
  };
  const workspace = (
    <div
      className={cn(
        'flex h-dvh flex-col overflow-hidden bg-bg',
        compact
          ? 'fixed inset-x-0 top-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]'
          : 'relative',
      )}
      style={keyboard ? { top: keyboard.top, height: keyboard.height } : undefined}
      data-testid="quant-workspace"
    >
      <TopBar
        onEnd={() => setDialog('end')}
        onShare={() => setDialog('share')}
        panels={[{ name: 'Scratchpad', Icon: NotebookPenIcon, panel: scratchPanel }]}
        compact={compact}
      />
      <main className="flex min-h-0 flex-1 flex-col">
        <EndedBanner />
        <InviteBanner />
        <RoomAnnouncements />
        <ClockNews onEnd={() => setDialog('end')} />

        {desktop ? (
          <Group
            orientation="horizontal"
            id={layoutId}
            className="min-h-0 flex-1"
            defaultLayout={mainLayout.defaultLayout}
            onLayoutChanged={mainLayout.onLayoutChanged}
          >
            <Panel
              id="question"
              defaultSize={isHost ? '35%' : '29%'}
              minSize={isHost ? '340px' : '260px'}
            >
              <PortalSlot node={questionNode} className="h-full" />
            </Panel>
            <ResizeHandle />
            <Panel id="chat" minSize="320px" defaultSize={isHost ? '35%' : '41%'}>
              <PortalSlot node={chatNode} className="h-full" />
            </Panel>
            <ResizeHandle />
            <Panel id="scratch" defaultSize="30%" minSize="240px" {...scratchPanel.props}>
              <PortalSlot node={scratchNode} className="h-full" />
            </Panel>
          </Group>
        ) : (
          <div className="relative min-h-0 flex-1" data-testid="pad-panes">
            {QUANT_PANES.map((p) => (
              <div
                key={p}
                id={`pane-${p}`}
                role="tabpanel"
                aria-labelledby={`pane-tab-${p}`}
                hidden={pane !== p}
                className="absolute inset-0"
              >
                <PortalSlot node={nodes[p]} className="h-full" />
              </div>
            ))}
          </div>
        )}
        {compact && !keyboard && (
          <PaneTabs
            pane={pane}
            onPane={setPane}
            tabs={[
              {
                id: 'question',
                label: isHost ? 'Desk' : 'Question',
                Icon: HelpCircleIcon,
                mark: unread.question && { testId: 'question-unread', spoken: 'new question' },
              },
              {
                id: 'scratch',
                label: 'Scratchpad',
                Icon: NotebookPenIcon,
                mark: scratchUnseen && { testId: 'scratch-unread', spoken: 'new work' },
              },
              {
                id: 'chat',
                label: isHost ? 'Chat & notes' : 'Chat',
                Icon: MessagesSquareIcon,
                count: unread.chat,
              },
            ]}
          />
        )}

        {questionNode && createPortal(questionContent, questionNode, 'question')}
        {scratchNode && createPortal(scratchContent, scratchNode, 'scratch')}
        {chatNode && createPortal(chatContent, chatNode, 'chat')}

        {compact && (
          <ShareDialog
            open={dialog === 'share'}
            onOpenChange={(o) => setDialog(o ? 'share' : null)}
          />
        )}
        {isHost ? <HostEndDialog {...end} compact={compact} /> : <EndDialog {...end} />}
      </main>
    </div>
  );
  return isHost ? (
    <HostRoomProvider notes={notesRef} focusChat={focusChat}>
      {workspace}
    </HostRoomProvider>
  ) : (
    workspace
  );
}
