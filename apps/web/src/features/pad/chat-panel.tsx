'use client';
import { CAPS, type InterviewerPause, type Message } from '@ipp/contracts';
import {
  AlertCircleIcon,
  BotOffIcon,
  ClockIcon,
  CpuIcon,
  HelpCircleIcon,
  KeyRoundIcon,
  MicIcon,
  MicOffIcon,
  MoreHorizontalIcon,
  PauseCircleIcon,
  RotateCwIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
} from 'lucide-react';
import {
  type ComponentType,
  createContext,
  forwardRef,
  type ReactNode,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CodeCopying } from '@/components/code-block';
import { Markdown } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu';
import { Tooltip } from '@/components/ui/tooltip';
import { AiKeyPrompt } from '@/features/ai-key/ai-key-prompt';
import { providerLabel, rejectedTitle } from '@/features/ai-key/logic';
import { ModelPicker } from '@/features/ai-key/model-picker';
import { ManageKeyDialog } from '@/features/ai-key/saved-key-line';
import { DailyLimitSection } from '@/features/ai-usage/daily-limit';
import { formatTimeOfDay, humanize } from '@/lib/format';
import { useAiKey } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { ChatComposer, NewMessagesButton, useStickToBottom } from './chat-parts';
import { questionNumber } from './questions';
import { usePad } from './session';
import { type ChatItem, chatItems, type PendingMessage, unansweredMessage } from './state';
import { useVoice, type VoiceMode } from './voice/use-voice';

export type ChatHandle = { focus(): void; toggleMic(): void };

export type MessageText = ComponentType<{ children: string; className?: string }>;

const ChatCtx = createContext<{
  Text: MessageText;
  questionNumber: (messageId: string) => number | null;
  streamingText: (text: string) => string;
}>({
  Text: Markdown,
  questionNumber: () => null,
  streamingText: (text) => text,
});

const INTENT_LABEL: Partial<Record<NonNullable<Message['intent']>, string>> = {
  greeting: 'intro',
  time_check: 'time check',
  wrap_up: 'wrapping up',
};

function InterviewerMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-md bg-surface-3 text-fg-muted',
        className,
      )}
    >
      <SparklesIcon className="size-3.5" />
    </span>
  );
}

function QuestionMessage({ m }: { m: Message }) {
  const { Text, questionNumber } = useContext(ChatCtx);
  return <QuestionCard m={m} n={questionNumber(m.id)} Text={Text} />;
}

export function QuestionCard({ m, n, Text }: { m: Message; n: number | null; Text: MessageText }) {
  return (
    <div className="animate-fade-in" data-testid="question-message">
      <div className="rounded-lg border border-accent/40 bg-accent-soft/30 px-3.5 py-3">
        <p className="mb-1.5 flex items-center gap-1.5 text-2xs text-fg-subtle">
          <HelpCircleIcon className="size-3.5 text-accent-text" aria-hidden />
          <span className="font-semibold tracking-wider text-accent-text uppercase">
            {n ? `Question ${n}` : 'Question'}
          </span>
          <span aria-hidden>·</span>
          <time dateTime={m.createdAt}>{formatTimeOfDay(m.createdAt)}</time>
        </p>
        <Text className="text-[14px] leading-relaxed">{m.text}</Text>
      </div>
    </div>
  );
}

function InterviewerMessage({ m }: { m: Message }) {
  const { Text } = useContext(ChatCtx);
  if (m.intent === 'question') return <QuestionMessage m={m} />;
  const proactive = m.kind === 'proactive';
  return (
    <div
      className="flex gap-2.5 animate-fade-in"
      data-testid={proactive ? 'proactive-message' : 'interviewer-message'}
    >
      <InterviewerMark className={cn(proactive && 'bg-proactive-soft text-proactive')} />
      <div
        className={cn(
          'min-w-0 flex-1',
          proactive && 'rounded-lg border border-proactive/35 bg-proactive-soft/40 px-3 py-2',
        )}
      >
        <p className="mb-0.5 flex items-center gap-1.5 text-2xs text-fg-subtle">
          {proactive ? (
            <span className="font-medium text-proactive">
              Spoke up
              {m.intent ? ` · ${INTENT_LABEL[m.intent] ?? humanize(m.intent).toLowerCase()}` : ''}
            </span>
          ) : (
            <span className="font-medium text-fg-muted">Interviewer</span>
          )}
          <span aria-hidden>·</span>
          <time dateTime={m.createdAt}>{formatTimeOfDay(m.createdAt)}</time>
        </p>
        <Text className="text-[13.5px] leading-relaxed">{m.text}</Text>
      </div>
    </div>
  );
}

export function CandidateBubble({
  text,
  via,
  meta,
  status,
  onRetry,
  who,
}: {
  text: string;
  via: 'text' | 'voice';
  meta: React.ReactNode;
  status?: PendingMessage['status'];
  onRetry?: () => void;
  who?: string;
}) {
  const mine = !who;
  return (
    <div className={cn('flex flex-col animate-fade-in', mine ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[88%] rounded-lg px-3 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words',
          mine
            ? 'rounded-br-sm bg-accent-soft text-fg'
            : 'rounded-bl-sm border border-border bg-surface-2',
          status === 'failed' && 'border border-bad/40 bg-bad-soft/60',
          status && status !== 'failed' && 'opacity-70',
        )}
      >
        {who && <p className="mb-0.5 text-2xs font-medium text-fg-muted">{who}</p>}
        {text}
      </div>
      <p className="mt-0.5 flex items-center gap-1 px-1 text-2xs text-fg-subtle">
        {via === 'voice' && <MicIcon className="size-3" aria-label="spoken" />}
        {status === 'failed' ? (
          <>
            <AlertCircleIcon className="size-3 text-bad" aria-hidden />
            <span className="text-bad-text">Not sent</span>
            <button
              type="button"
              onClick={onRetry}
              className="ml-1 inline-flex items-center gap-0.5 font-medium text-accent-text hover:underline"
            >
              <RotateCwIcon className="size-3" /> Try again
            </button>
          </>
        ) : status === 'queued' ? (
          <>
            <ClockIcon className="size-3" aria-hidden /> Sends when you are back online
          </>
        ) : status ? (
          'Sending…'
        ) : (
          meta
        )}
      </p>
    </div>
  );
}

function Thinking() {
  return (
    <div
      className="flex items-center gap-2.5 animate-fade-in"
      data-testid="interviewer-thinking"
      role="status"
    >
      <InterviewerMark />
      <span className="flex items-center gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="size-1.5 animate-pulse-dot rounded-full bg-fg-subtle"
            style={{ animationDelay: `${i * 160}ms` }}
          />
        ))}
      </span>
      <span className="text-xs text-fg-subtle">Interviewer is thinking</span>
    </div>
  );
}

function Item({ item, onSendAgain }: { item: ChatItem; onSendAgain?: () => void }) {
  const { me, retryPending } = usePad();
  const { Text, streamingText } = useContext(ChatCtx);
  if (item.kind === 'streaming')
    return (
      <div className="flex gap-2.5" data-testid="streaming-message">
        <InterviewerMark />
        <div className="min-w-0 flex-1">
          <p className="mb-0.5 text-2xs font-medium text-fg-muted">Interviewer</p>
          <div className="relative">
            <Text className="text-[13.5px] leading-relaxed">{streamingText(item.text)}</Text>
            <span
              aria-hidden
              className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse rounded-[1px] bg-accent align-baseline"
            />
          </div>
        </div>
      </div>
    );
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
  if (m.role === 'interviewer') return <InterviewerMessage m={m} />;
  return (
    <CandidateBubble
      text={m.text}
      via={m.via}
      who={m.userId && m.userId !== me.id ? 'Collaborator' : undefined}
      meta={
        <>
          {formatTimeOfDay(m.createdAt)}
          {onSendAgain && (
            <button
              type="button"
              onClick={onSendAgain}
              className="touch-hit ml-1 inline-flex items-center gap-0.5 font-medium text-accent-text hover:underline"
            >
              <RotateCwIcon className="size-3" /> Send again
            </button>
          )}
        </>
      }
    />
  );
}

function VoiceBar({ voice }: { voice: ReturnType<typeof useVoice> }) {
  const push = voice.mode === 'push';
  // Hands-free without headphones hears nothing while the interviewer speaks.
  const waiting = voice.listening && voice.speaking && !push && !voice.headphones;
  return (
    <div className="border-t border-border bg-surface-2/60 px-3 py-2.5" data-testid="voice-bar">
      {!voice.supported.recognition ? (
        <p className="text-xs text-fg-muted">
          This browser cannot recognise speech, so you can type instead. Replies are still read
          aloud{voice.supported.synthesis ? '' : ' where supported'}.
        </p>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-pressed={voice.listening}
            aria-label={
              voice.listening ? 'Stop talking' : push ? 'Hold to talk' : 'Start listening'
            }
            onPointerDown={(e) => {
              if (!push) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              voice.start();
            }}
            onPointerUp={() => push && voice.stop()}
            onPointerCancel={() => push && voice.stop()}
            onClick={() => !push && voice.toggle()}
            onKeyDown={(e) => {
              if (push && (e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                voice.start();
              }
            }}
            onKeyUp={(e) => {
              if (push && (e.key === ' ' || e.key === 'Enter')) voice.stop();
            }}
            className={cn(
              'relative flex size-10 shrink-0 touch-none items-center justify-center rounded-full border transition-colors select-none [-webkit-touch-callout:none] max-lg:size-12',
              voice.listening
                ? 'border-transparent bg-bad text-white'
                : 'border-border-strong bg-surface text-fg hover:bg-surface-3',
            )}
          >
            {voice.listening && !waiting && (
              <span className="absolute inset-0 animate-ping rounded-full bg-bad/30" aria-hidden />
            )}
            <MicIcon className="relative size-4.5" />
          </button>
          <div className="min-w-0 flex-1" aria-live="polite">
            {voice.listening && !waiting ? (
              // Of a long answer the newest lines stay in view.
              <div className="flex max-h-15 flex-col-reverse overflow-hidden text-sm text-fg">
                {voice.interim || (
                  <span className="text-fg-muted">
                    Listening…{push && ' It is sent when you stop.'}
                  </span>
                )}
              </div>
            ) : voice.speaking ? (
              <p className="flex items-center gap-1.5 text-sm text-fg-muted">
                <Volume2Icon className="size-4 text-accent-text" aria-hidden /> Speaking.{' '}
                {waiting
                  ? 'Then it is your turn.'
                  : push
                    ? 'Hold the mic to interrupt.'
                    : 'Start talking to interrupt.'}
              </p>
            ) : (
              <p className="text-sm text-fg-muted">
                <span className="max-lg:hidden">
                  {push ? 'Hold the mic, or press ' : 'Click the mic or press '}
                  <Kbd keys="Alt+M" /> {push ? 'to talk' : 'to start hands-free'}
                </span>
                <span className="lg:hidden">
                  {push ? 'Hold the mic to talk' : 'Tap the mic to start hands-free'}
                </span>
              </p>
            )}
            {voice.error && voice.error.code !== 'unsupported' && (
              <p className="mt-0.5 text-xs text-bad-text">{voice.error.message}</p>
            )}
          </div>
          {voice.speaking && (
            <Tooltip label="Stop speaking">
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={voice.stopSpeaking}
                aria-label="Stop speaking"
              >
                <SquareIcon />
              </Button>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}

function ModelDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { state, updateInterviewer } = usePad();
  const m = state.interviewerModel;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" onKeyDown={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Interviewer model</DialogTitle>
          <DialogDescription>
            {m
              ? `Now: ${m.id} (${providerLabel(m.provider)}${m.chosen ? '' : ', default'}). The next message uses the new choice.`
              : 'The interviewer runs on your own API key.'}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="pb-5">
          <ModelPicker
            value={state.pad.interviewer.model}
            onChange={(model) => updateInterviewer({ model })}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

/** Shown instead of the interviewer while the pad owner has no usable API key. */
function KeyNeeded({ note }: { note?: ReactNode }) {
  const { state, setInterviewerKey } = usePad();
  const rejected = state.interviewerKey === 'rejected';
  const own = useAiKey(state.role === 'owner');
  if (state.role !== 'owner')
    return (
      <p
        className="m-3 flex items-start gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-fg-muted"
        role="status"
        data-testid="ai-key-prompt"
        data-state={state.interviewerKey}
      >
        <BotOffIcon className="mt-px size-4 shrink-0" aria-hidden />
        <span>
          {rejected
            ? 'The interviewer is paused: the AI provider rejected the pad owner’s API key.'
            : 'The interviewer joins once the pad owner adds their AI API key.'}{' '}
          {note ?? 'You can still code, run tests and chat.'}
        </span>
      </p>
    );
  return (
    <AiKeyPrompt
      className="m-3"
      size="sm"
      state={rejected ? 'rejected' : 'missing'}
      title={
        rejected ? rejectedTitle(own.data?.provider) : 'The interviewer runs on your own AI API key'
      }
      dialogTitle={rejected ? 'Update your API key' : undefined}
      onSaved={() => setInterviewerKey('active')}
    >
      {note ??
        (rejected
          ? 'The interviewer is paused. Save a working key and it picks up from here.'
          : 'Add one and it joins right away. Your code and chat stay as they are.')}
    </AiKeyPrompt>
  );
}

/** The state's pause, until its time is up: the day turns without the server saying so. */
function useInterviewerPause(): InterviewerPause | null {
  const { interviewerPaused: paused } = usePad().state;
  const [over, setOver] = useState<InterviewerPause | null>(null);
  useEffect(() => {
    if (!paused?.resetsAt) return;
    const t = setTimeout(
      () => setOver(paused),
      Math.max(0, Date.parse(paused.resetsAt) - Date.now()),
    );
    return () => clearTimeout(t);
  }, [paused]);
  return paused === over ? null : paused;
}

/** Shown while the interviewer is silent because a limit was reached. */
function PausedNotice({ resetsAt }: InterviewerPause) {
  const { state } = usePad();
  const [open, setOpen] = useState(false);
  const owner = state.role === 'owner';
  const meanwhile =
    state.pad.format === 'quant'
      ? 'You can still use the scratchpad and chat.'
      : 'You can still code, run tests and chat.';
  return (
    <div
      className="m-3 flex items-start gap-2 rounded-md border border-warn/40 bg-warn-soft/60 px-3 py-2 text-xs"
      role="status"
      data-testid="interviewer-paused"
    >
      <PauseCircleIcon className="mt-px size-4 shrink-0 text-warn-text" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-fg">
          {resetsAt
            ? `Paused: daily AI limit reached, resets at ${formatTimeOfDay(resetsAt)}`
            : 'The interviewer has sent all the messages it can in this interview'}
        </p>
        <p className="mt-0.5 text-fg-muted">
          {resetsAt && !owner && 'The limit is the pad owner’s. '}
          {meanwhile}
        </p>
        {resetsAt && owner && (
          <Button size="xs" className="mt-2 max-lg:h-9" onClick={() => setOpen(true)}>
            Change the limit
          </Button>
        )}
      </div>
      {owner && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-2xl" onKeyDown={(e) => e.stopPropagation()}>
            <DialogHeader>
              <DialogTitle>Your daily AI limit</DialogTitle>
              <DialogDescription>
                Once there is room under it, the interviewer picks up from here.
              </DialogDescription>
            </DialogHeader>
            <DialogBody className="pb-5">
              <DailyLimitSection />
            </DialogBody>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

const asWritten = (text: string) => text;

type ChatPanelProps = {
  className?: string;
  Text?: MessageText;
  streamingText?: (text: string) => string;
  /** The interviewer cannot be turned off here (a quant pad's round needs it). */
  lockInterviewer?: boolean;
  placeholder?: string;
  emptyState?: { title: string; body: string };
  /** What the pad does without the interviewer, and once it is back. */
  keyNote?: ReactNode;
  /** Messages to send with one tap. */
  quickReplies?: readonly { label: string; text: string }[];
};

export const ChatPanel = forwardRef<ChatHandle, ChatPanelProps>(function ChatPanel(
  {
    className,
    Text = Markdown,
    streamingText = asWritten,
    lockInterviewer = false,
    placeholder = 'Ask a question or explain your approach…',
    emptyState = {
      title: 'Your interviewer will join shortly',
      body: 'Ask clarifying questions here, and think out loud as you work. The interviewer reads your code as you type.',
    },
    keyNote,
    quickReplies = [],
  },
  ref,
) {
  const { state, sendChat, readOnly, updateInterviewer, socketStatus, assessment } = usePad();
  const [modelDialog, setModelDialog] = useState(false);
  const [keyDialog, setKeyDialog] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const items = useMemo(() => chatItems(state), [state]);
  const round = state.round;
  const unanswered = readOnly || state.thinking ? null : unansweredMessage(items, state.me);
  const ctx = useMemo(
    () => ({ Text, streamingText, questionNumber: (id: string) => questionNumber(round, id) }),
    [Text, streamingText, round],
  );
  const enabled = state.pad.interviewer.enabled;
  const available = state.interviewerAvailable && enabled;
  const pause = useInterviewerPause();
  const paused = available && !readOnly ? pause : null;
  const voiceOn = available && state.pad.interviewer.voice && !readOnly;

  const voice = useVoice({
    enabled: voiceOn,
    messages: state.messages,
    round,
    onUtterance: (t) => {
      if (readOnly) return;
      for (let i = 0; i < t.length; i += CAPS.chatChars)
        sendChat(t.slice(i, i + CAPS.chatChars), 'voice');
    },
  });

  useImperativeHandle(ref, () => ({
    focus: () => input.current?.focus(),
    toggleMic: () => voiceOn && voice.toggle(),
  }));

  const streamingLen = Object.values(state.streaming).reduce((n, s) => n + s.text.length, 0);
  const { scroller, onScroll, toBottom, unseen } = useStickToBottom(
    items.length,
    `${streamingLen} ${state.thinking}`,
  );

  return (
    <section
      aria-label="Interviewer chat"
      className={cn('flex h-full flex-col bg-surface', className)}
    >
      <header className="flex h-9 shrink-0 items-center gap-2 border-b border-border pr-1.5 pl-3">
        <span className="text-sm font-medium">Interviewer</span>
        {available ? (
          <span className="flex items-center gap-1.5 text-xs text-fg-subtle">
            <span
              className={cn(
                'size-1.5 rounded-full',
                socketStatus === 'open' && !paused ? 'bg-ok' : 'bg-warn',
              )}
              aria-hidden
            />
            {paused
              ? 'paused'
              : state.thinking
                ? 'thinking'
                : socketStatus === 'open'
                  ? humanize(state.pad.interviewer.style)
                  : 'connecting'}
          </span>
        ) : (
          <span className="text-xs text-fg-subtle">
            {!enabled
              ? 'off'
              : state.interviewerKey === 'rejected'
                ? 'key rejected'
                : 'needs a key'}
          </span>
        )}
        <div className="ml-auto flex items-center gap-0.5">
          {available && !readOnly && (
            <Tooltip label={voiceOn ? 'Turn voice off' : 'Turn voice on'}>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-pressed={voiceOn}
                aria-label="Voice mode"
                onClick={() => updateInterviewer({ voice: !voiceOn })}
                className={cn('max-lg:size-9', voiceOn && 'text-accent-text')}
              >
                {voiceOn ? <MicIcon /> : <MicOffIcon />}
              </Button>
            </Tooltip>
          )}
          {available && !readOnly && (
            <Menu>
              <MenuTrigger asChild>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Interviewer options"
                  className="max-lg:size-9"
                >
                  <MoreHorizontalIcon />
                </Button>
              </MenuTrigger>
              <MenuContent align="end" className="w-60">
                <MenuLabel>Speaks up unprompted</MenuLabel>
                <MenuRadioGroup
                  value={state.pad.interviewer.proactivity}
                  onValueChange={(v) =>
                    updateInterviewer({ proactivity: v as 'low' | 'normal' | 'high' })
                  }
                >
                  <MenuRadioItem value="low">Rarely</MenuRadioItem>
                  <MenuRadioItem value="normal">Sometimes</MenuRadioItem>
                  <MenuRadioItem value="high">Often</MenuRadioItem>
                </MenuRadioGroup>
                <MenuSeparator />
                <MenuLabel>Voice input</MenuLabel>
                <MenuRadioGroup
                  value={voice.mode}
                  onValueChange={(v) => voice.setMode(v as VoiceMode)}
                >
                  <MenuRadioItem value="push">Push to talk</MenuRadioItem>
                  <MenuRadioItem value="handsfree">Hands-free</MenuRadioItem>
                </MenuRadioGroup>
                {voice.mode === 'handsfree' && (
                  <MenuCheckboxItem
                    checked={voice.headphones}
                    onCheckedChange={(on) => voice.setHeadphones(on === true)}
                  >
                    I use headphones, so I can interrupt
                  </MenuCheckboxItem>
                )}
                <MenuSeparator />
                <MenuLabel>Model</MenuLabel>
                {state.role === 'owner' ? (
                  <MenuItem onSelect={() => setModelDialog(true)} data-testid="interviewer-model">
                    <CpuIcon />
                    <span className="min-w-0 flex-1 truncate font-mono text-xs">
                      {state.interviewerModel?.id ?? 'Provider default'}
                    </span>
                    <span className="text-xs text-fg-subtle">Change…</span>
                  </MenuItem>
                ) : (
                  <p
                    className="truncate px-2 pb-1.5 font-mono text-xs text-fg-muted"
                    data-testid="interviewer-model"
                  >
                    {state.interviewerModel?.id ?? 'Provider default'}
                  </p>
                )}
                {state.role === 'owner' && (
                  <MenuItem onSelect={() => setKeyDialog(true)} data-testid="interviewer-key">
                    <KeyRoundIcon />
                    <span className="min-w-0 flex-1">API key</span>
                    <span className="text-xs text-fg-subtle">Change or remove…</span>
                  </MenuItem>
                )}
                {!lockInterviewer && (
                  <>
                    <MenuSeparator />
                    <MenuItem onSelect={() => updateInterviewer({ enabled: false })}>
                      <BotOffIcon /> Turn the interviewer off
                    </MenuItem>
                  </>
                )}
              </MenuContent>
            </Menu>
          )}
          {state.role === 'owner' && !readOnly && (
            <>
              <ModelDialog open={modelDialog} onOpenChange={setModelDialog} />
              <ManageKeyDialog open={keyDialog} onOpenChange={setKeyDialog} />
            </>
          )}
        </div>
      </header>

      {!enabled ? (
        <div className="m-3 flex items-center gap-2 rounded-md border border-border bg-surface-2 px-3 py-2 text-xs text-fg-muted">
          <BotOffIcon className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">The interviewer is off for this pad.</span>
          {!readOnly && !assessment && (
            <Button size="xs" onClick={() => updateInterviewer({ enabled: true })}>
              Turn on
            </Button>
          )}
        </div>
      ) : !state.interviewerAvailable && !readOnly ? (
        <KeyNeeded note={keyNote} />
      ) : paused ? (
        <PausedNotice {...paused} />
      ) : null}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          onScroll={onScroll}
          className="stable-gutter h-full overflow-y-auto px-3 py-4"
          aria-live="polite"
          aria-relevant="additions"
        >
          {items.length === 0 && !state.thinking ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center text-sm text-fg-muted">
              <SparklesIcon className="mb-2 size-5 text-fg-subtle" aria-hidden />
              <p className="font-medium text-fg">
                {available ? emptyState.title : 'No messages yet'}
              </p>
              <p className="mt-1 max-w-60 text-xs">
                {available
                  ? emptyState.body
                  : 'Messages you send appear here for everyone in the pad.'}
              </p>
            </div>
          ) : (
            <ChatCtx.Provider value={ctx}>
              <CodeCopying value={true}>
                <div className="space-y-4">
                  {items.map((it) => (
                    <Item
                      onSendAgain={
                        it.kind === 'message' && it.message.id === unanswered?.id
                          ? () => sendChat(unanswered.text)
                          : undefined
                      }
                      key={
                        it.kind === 'message'
                          ? it.message.id
                          : it.kind === 'streaming'
                            ? it.id
                            : it.pending.localId
                      }
                      item={it}
                    />
                  ))}
                  {state.thinking && Object.keys(state.streaming).length === 0 && <Thinking />}
                </div>
              </CodeCopying>
            </ChatCtx.Provider>
          )}
        </div>
        <NewMessagesButton unseen={unseen} onClick={toBottom} />
      </div>

      {voiceOn && <VoiceBar voice={voice} />}

      {!readOnly && available && quickReplies.length > 0 && (
        <div className="flex shrink-0 gap-2 px-2.5 pt-1 pb-2" data-testid="quick-replies">
          {quickReplies.map((q) => (
            <Button
              key={q.label}
              size="xs"
              className="max-lg:h-9 max-lg:px-3"
              title={q.text}
              aria-disabled={state.thinking || state.pending.length > 0}
              onClick={() => {
                sendChat(q.text);
                toBottom();
              }}
            >
              {q.label}
            </Button>
          ))}
        </div>
      )}

      {!readOnly && (
        <ChatComposer
          input={input}
          placeholder={
            paused
              ? 'The interviewer is paused…'
              : available
                ? placeholder
                : 'Message collaborators…'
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
