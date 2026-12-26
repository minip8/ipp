'use client';
import { MessagesSquareIcon } from 'lucide-react';
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { Markdown } from '@/components/markdown';
import {
  CandidateBubble,
  type ChatHandle,
  type MessageText,
  QuestionCard,
} from '@/features/pad/chat-panel';
import { ChatComposer, NewMessagesButton, useStickToBottom } from '@/features/pad/chat-parts';
import { usePresence } from '@/features/pad/presence';
import { questionNumber } from '@/features/pad/questions';
import { usePad } from '@/features/pad/session';
import { type ChatItem, chatItems } from '@/features/pad/state';
import { formatTimeOfDay } from '@/lib/format';
import { cn } from '@/lib/utils';
import { authorName, peopleOf, roomSubtitle } from './logic';

function Item({ item, Text }: { item: ChatItem; Text: MessageText }) {
  const { me, state, retryPending } = usePad();
  if (item.kind === 'streaming') return null;
  if (item.kind === 'pending')
    return (
      <CandidateBubble
        text={item.pending.text}
        via={item.pending.via}
        status={item.pending.status}
        onRetry={() => retryPending(item.pending.localId)}
        meta={formatTimeOfDay(item.pending.createdAt)}
      />
    );
  const m = item.message;
  if (m.intent === 'question' && m.role === 'interviewer')
    return <QuestionCard m={m} n={questionNumber(state.round, m.id)} Text={Text} />;
  return (
    <CandidateBubble
      text={m.text}
      via={m.via}
      who={m.userId === me.id ? undefined : authorName(m, state.members)}
      meta={formatTimeOfDay(m.createdAt)}
    />
  );
}

export const RoomChat = forwardRef<
  ChatHandle,
  {
    className?: string;
    bare?: boolean;
    Text?: MessageText;
    empty?: { host: string; candidate: string };
  }
>(function RoomChat({ className, bare, Text = Markdown, empty }, ref) {
  const { state, me, isHost, isObserver, sendChat, ended, socketStatus } = usePad();
  const input = useRef<HTMLTextAreaElement>(null);
  const items = useMemo(() => chatItems(state), [state]);

  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    toggleMic: () => {},
  }));

  const { scroller, onScroll, toBottom, unseen } = useStickToBottom(items.length);

  const { here } = usePresence();
  const people = peopleOf(state.members, here, me.id);
  const someoneHere = people.some((p) => p.here && p.userId !== me.id);

  return (
    <section aria-label="Chat" className={cn('flex h-full flex-col bg-surface', className)}>
      {!bare && (
        <header className="flex h-9 shrink-0 items-center gap-2 border-b border-border px-3">
          <span className="text-sm font-medium">Chat</span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-fg-subtle">
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                socketStatus !== 'open' ? 'bg-warn' : someoneHere ? 'bg-ok' : 'bg-fg-subtle/50',
              )}
              aria-hidden
            />
            <span className="truncate" data-testid="room-people">
              {socketStatus === 'open' ? roomSubtitle(people, me.id) : 'connecting'}
            </span>
          </span>
        </header>
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          onScroll={onScroll}
          className="stable-gutter h-full overflow-y-auto px-3 py-4"
          aria-live="polite"
          aria-relevant="additions"
        >
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center text-sm text-fg-muted">
              <MessagesSquareIcon className="mb-2 size-5 text-fg-subtle" aria-hidden />
              <p className="font-medium text-fg">No messages yet</p>
              <p className="mt-1 max-w-60 text-xs">
                {isHost
                  ? (empty?.host ??
                    'Everyone in the room sees what is written here. Your notes and the AI second opinion stay with you.')
                  : (empty?.candidate ??
                    'Ask your interviewer anything here. Everyone in the room sees what you write.')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((it) => (
                <Item
                  key={
                    it.kind === 'message'
                      ? it.message.id
                      : it.kind === 'streaming'
                        ? it.id
                        : it.pending.localId
                  }
                  item={it}
                  Text={Text}
                />
              ))}
            </div>
          )}
        </div>
        <NewMessagesButton unseen={unseen} onClick={toBottom} />
      </div>

      {!ended && (
        <ChatComposer
          input={input}
          placeholder={
            isHost
              ? 'Message your candidate…'
              : isObserver
                ? 'Message the room…'
                : 'Message your interviewer…'
          }
          onSend={(text) => {
            sendChat(text);
            toBottom();
          }}
        />
      )}
    </section>
  );
});
