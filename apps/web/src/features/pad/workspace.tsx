'use client';
import { BLANK_SCAFFOLDS, LANGUAGES, type Language, YDOC } from '@ipp/contracts';
import {
  CodeXmlIcon,
  FileCode2Icon,
  FileTextIcon,
  FlaskConicalIcon,
  LockIcon,
  MessagesSquareIcon,
  PenToolIcon,
  PlayIcon,
  Redo2Icon,
  RotateCcwIcon,
  SendIcon,
  SquareTerminalIcon,
  Undo2Icon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Group, Panel, type PanelImperativeHandle, useDefaultLayout } from 'react-resizable-panels';
import { toast } from 'sonner';
import { LANG_FILE, LANG_LABEL } from '@/components/domain';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Tooltip } from '@/components/ui/tooltip';
import { soloDetail, soloHome } from '@/features/problem/logic';
import { RoomAnnouncements } from '@/features/room/announcements';
import { ChangeProblemDialog } from '@/features/room/change-problem-dialog';
import { InviteBanner } from '@/features/room/invite-banner';
import { useProblemNews } from '@/features/room/problem-news';
import { RoomSidePanel } from '@/features/room/side-panel';
import { cn } from '@/lib/utils';
import { type ChatHandle, ChatPanel } from './chat-panel';
import { ClockNews } from './clock-news';
import { ConsolePanel, compileAll, useConsoleState } from './console/console-panel';
import { EndDialog, ResetDialog, SettingsDialog, ShareDialog, ShortcutsDialog } from './dialogs';
import { undoManagerOf } from './editor/binding';
import {
  CodeEditor,
  type EditorCommand,
  type EditorHandle,
  type EditorKey,
} from './editor/code-editor';
import { savedEditorSettingKeys, useEditorSettings } from './editor/settings';
import {
  clearUnread,
  incomingMessages,
  initialPane,
  NO_UNREAD,
  newlyFinished,
  noteActivity,
  PANES,
  type Pane,
  togglePane,
  touchEditorSettings,
  type Unread,
} from './layout';
import { EndedBanner, ResizeHandle } from './pad-chrome';
import { PaneTabs } from './pane-tabs';
import { ProblemPanel } from './problem-panel';
import { usePad, useSaveState } from './session';
import { SHORTCUTS, type ShortcutId, useShortcuts } from './shortcuts';
import { useSidePanel } from './side-panels';
import { TopBar } from './top-bar';
import { useBlurTelemetry } from './use-blur-telemetry';
import { PortalSlot, useIsDesktop, useKeyboardBox, usePortalNode } from './use-layout';
import { Whiteboard } from './whiteboard';

const storage = typeof window === 'undefined' ? undefined : window.localStorage;

const RESET_TOAST = 'code-reset';

function CompactRunButtons({
  onRun,
  onTests,
  onSubmit,
}: {
  onRun: () => void;
  onTests: () => void;
  onSubmit: () => void;
}) {
  const { state, busyMode, readOnly, synced } = usePad();
  if (readOnly) return null;
  const disabled = !synced || busyMode !== null;
  const spin = (mode: string) => busyMode === mode;
  return (
    <div
      className="flex shrink-0 items-center gap-2 border-t border-border bg-surface px-2 py-2"
      role="toolbar"
      aria-label="Run"
    >
      <Button
        size="lg"
        variant={state.problem ? 'secondary' : 'primary'}
        className="min-w-0 flex-1 px-2 text-sm"
        onClick={onRun}
        disabled={disabled}
        data-testid="run-file"
      >
        {spin('file') ? <Spinner /> : <PlayIcon className="fill-current" />} Run
      </Button>
      {state.problem && (
        <>
          <Button
            size="lg"
            variant="secondary"
            className="min-w-0 flex-1 px-2 text-sm"
            onClick={onTests}
            disabled={disabled}
            data-testid="run-tests"
          >
            {spin('samples') || spin('custom') ? <Spinner /> : <FlaskConicalIcon />} Run tests
          </Button>
          <Button
            size="lg"
            variant="primary"
            className="min-w-0 flex-1 px-2 text-sm"
            onClick={onSubmit}
            disabled={disabled}
            data-testid="submit"
          >
            {spin('submit') ? <Spinner /> : <SendIcon />} Submit
          </Button>
        </>
      )}
    </div>
  );
}

const KEYS = [...'{}()[];:<>='];

/** Above a phone's keyboard, which has no Tab and no undo and hides the brackets. */
function KeyRow({ onKey }: { onKey: (key: EditorKey) => void }) {
  const key = (label: string, value: EditorKey, face: ReactNode, className?: string) => (
    <Button
      key={label}
      size="icon"
      variant="ghost"
      aria-label={label}
      className={cn('h-10 w-9 shrink-0 font-mono text-base', className)}
      onClick={() => onKey(value)}
    >
      {face}
    </Button>
  );
  return (
    <div
      className="flex shrink-0 items-center border-t border-border bg-surface px-1"
      role="toolbar"
      aria-label="Editor keys"
      // The focus must stay in the editor, or the keyboard closes.
      onMouseDown={(e) => e.preventDefault()}
    >
      {key('Undo', 'undo', <Undo2Icon />)}
      {key('Redo', 'redo', <Redo2Icon />)}
      {key('Tab', 'tab', 'Tab', 'w-11 font-sans text-sm')}
      <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden />
      <div className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
        {KEYS.map((text) => key(text, { text }, text))}
      </div>
    </div>
  );
}

/** On the desktop toolbar (`@container/toolbar`), where the centre panel is too narrow for it. */
const NARROW_ICON_ONLY = '@max-[41rem]/toolbar:sr-only';

function RunButtons({
  onRun,
  onTests,
  onSubmit,
}: {
  onRun: () => void;
  onTests: () => void;
  onSubmit: () => void;
}) {
  const { state, busyMode, readOnly, synced } = usePad();
  const disabled = readOnly || !synced || busyMode !== null;
  const spin = (mode: string) => busyMode === mode;
  if (!state.problem)
    return (
      <Tooltip label="Run the file as written" shortcut="Mod+Enter">
        <Button
          size="sm"
          variant="primary"
          onClick={onRun}
          disabled={disabled}
          data-testid="run-file"
        >
          {spin('file') ? <Spinner /> : <PlayIcon className="fill-current" />} Run
        </Button>
      </Tooltip>
    );
  return (
    <div className="flex items-center gap-1.5">
      <Tooltip label="Run the file as written, with your own main()" shortcut="Mod+Enter">
        <Button
          size="sm"
          variant="secondary"
          onClick={onRun}
          disabled={disabled}
          data-testid="run-file"
        >
          {spin('file') ? <Spinner /> : <PlayIcon className="fill-current" />}
          <span className={NARROW_ICON_ONLY}>Run</span>
        </Button>
      </Tooltip>
      <Tooltip label="Check your class against the sample tests" shortcut="Mod+'">
        <Button
          size="sm"
          variant="secondary"
          onClick={onTests}
          disabled={disabled}
          data-testid="run-tests"
        >
          {spin('samples') || spin('custom') ? <Spinner /> : <FlaskConicalIcon />}
          <span className={NARROW_ICON_ONLY}>Run tests</span>
        </Button>
      </Tooltip>
      <Tooltip label="Run all tests, including hidden ones" shortcut="Mod+Shift+Enter">
        <Button
          size="sm"
          variant="primary"
          onClick={onSubmit}
          disabled={disabled}
          data-testid="submit"
        >
          {spin('submit') ? <Spinner /> : <SendIcon />} Submit
        </Button>
      </Tooltip>
    </div>
  );
}

/** Quicker than this, a save is not worth a flicker on every key. */
const SAVING_SHOWN_AFTER_MS = 1000;

function SaveStatus() {
  const saveState = useSaveState();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (saveState !== 'saving') return;
    const t = setTimeout(() => setSlow(true), SAVING_SHOWN_AFTER_MS);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [saveState]);
  return (
    <span role="status" data-testid="save-status" data-state={saveState}>
      {saveState === 'unsaved' ? (
        <span className="font-medium text-warn-text">Not saved</span>
      ) : slow ? (
        'Saving…'
      ) : (
        'Saved'
      )}
    </span>
  );
}

function StatusBar({ cursor }: { cursor: { line: number; col: number } }) {
  const { state, readOnly } = usePad();
  const settings = useEditorSettings();
  return (
    <footer className="flex h-6 shrink-0 items-center gap-4 border-t border-border bg-surface-2 px-3 text-2xs text-fg-subtle">
      {readOnly && (
        <span className="flex items-center gap-1 text-fg-muted">
          <LockIcon className="size-3" aria-hidden /> Read-only
        </span>
      )}
      <span className="tabular">
        Ln {cursor.line}, Col {cursor.col}
      </span>
      <span>Spaces: {settings.tabSize}</span>
      {settings.keymap !== 'standard' && <span className="capitalize">{settings.keymap}</span>}
      <span className="ml-auto">{LANG_LABEL[state.pad.language]}</span>
      <SaveStatus />
    </footer>
  );
}

export function Workspace() {
  const pad = usePad();
  const { state, readOnly, collab, startRun, setLanguage, telemetry, running, busyMode } = pad;
  const router = useRouter();
  const settings = useEditorSettings();
  const cs = useConsoleState(state.pad.id, pad.isRoom ? state.pad.problemSlug : null);
  const editorRef = useRef<EditorHandle>(null);
  const chatRef = useRef<ChatHandle>(null);
  const problemPanel = useSidePanel();
  const chatPanel = useSidePanel();
  const consolePanel = useRef<PanelImperativeHandle>(null);
  const [view, setView] = useState<'code' | 'board'>('code');
  // Kept from its first use on, with its zoom, tool and undo history.
  const [boardOpened, setBoardOpened] = useState(false);
  const [dialog, setDialog] = useState<
    null | 'settings' | 'shortcuts' | 'end' | 'reset' | 'problem' | 'share'
  >(null);
  const problem = state.problem;
  const languages = problem?.languages ?? LANGUAGES;
  const watched = !readOnly && !pad.isHost;
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  // Below lg the pad is one pane at a time with a tab bar (see layout.ts). The panels are rendered
  // once, into nodes that each layout attaches where it wants them, so crossing the breakpoint
  // (a tablet turning round, a window resized) keeps the editor, the chat and the console as they
  // were instead of remounting them.
  const desktop = useIsDesktop();
  const compact = !desktop;
  const keyboard = useKeyboardBox(compact);
  const [pane, setPaneState] = useState<Pane>(() => initialPane(Boolean(state.problem)));
  const paneRef = useRef(pane);
  paneRef.current = pane;
  const [unread, setUnread] = useState<Unread>(NO_UNREAD);
  const setPane = (p: Pane) => {
    setPaneState(p);
    setUnread((u) => clearUnread(u, p));
  };
  const nodeClass = 'relative h-full w-full overflow-hidden';
  const problemNode = usePortalNode(nodeClass);
  const editorNode = usePortalNode(nodeClass);
  const consoleNode = usePortalNode(nodeClass);
  const chatNode = usePortalNode(nodeClass);

  const seenMessages = useRef(state.messages.length);
  const finishedRuns = useRef(
    new Set(state.runs.filter((r) => r.status === 'finished').map((r) => r.id)),
  );
  useEffect(() => {
    const messages = incomingMessages(state.messages, seenMessages.current, state.me);
    seenMessages.current = state.messages.length;
    const finished = newlyFinished(finishedRuns.current, state.runs);
    for (const id of finished) finishedRuns.current.add(id);
    const showing = compact ? paneRef.current : chatPanel.shown ? 'chat' : 'code';
    setUnread((u) =>
      noteActivity(u, showing, { messages, finishedRuns: compact ? finished.length : 0 }),
    );
  }, [state.messages, state.runs, state.me, compact, chatPanel.shown]);

  // Monaco measures its box; a pane that was display:none measured 0 x 0.
  useEffect(() => {
    if (!compact || pane !== 'code') return;
    const f = requestAnimationFrame(() => editorRef.current?.layout());
    return () => cancelAnimationFrame(f);
  }, [compact, pane]);

  const editorSettings = useMemo(
    () => (compact ? touchEditorSettings(settings, savedEditorSettingKeys()) : settings),
    [compact, settings],
  );

  const mainLayout = useDefaultLayout({
    id: 'ipp-pad-main',
    storage,
    panelIds: ['problem', 'center', 'chat'],
  });
  const centerLayout = useDefaultLayout({
    id: 'ipp-pad-center',
    storage,
    panelIds: ['editor', 'console'],
  });

  const lang = state.pad.language;
  const latestFinished = useMemo(
    () => [...state.runs].reverse().find((r) => r.status === 'finished') ?? null,
    [state.runs],
  );

  const showResults = () => {
    cs.setTab('result');
    if (compact) setPane('console');
    else consolePanel.current?.expand();
  };
  /** The place the run was started from stays in view when it is refused. */
  const start = async (...args: Parameters<typeof startRun>) => {
    const refusal = await startRun(...args);
    if (!refusal) return showResults();
    if (!compact) consolePanel.current?.expand();
    else if (paneRef.current !== 'console')
      toast.warning(refusal.title, { description: refusal.description });
  };
  const run = () => void start('file', { stdin: cs.stdin });
  const runTests = () => void (problem && start('samples'));
  const submit = () => void (problem && start('submit'));
  const runCustom = () => {
    const tests = problem && compileAll(problem.signature, cs.drafts).tests;
    if (tests?.length) void start('custom', { customTests: tests });
  };
  const toggleConsole = () => {
    const p = consolePanel.current;
    if (p?.isCollapsed()) p.expand();
    else p?.collapse();
  };

  const handlers: Partial<Record<ShortcutId, () => void>> = {
    run: () => !readOnly && !busyMode && run(),
    runTests: () => !readOnly && !busyMode && runTests(),
    submit: () => !readOnly && !busyMode && submit(),
    save: () =>
      toast.message('Your code saves automatically', {
        description: 'Everyone in the pad sees every keystroke.',
      }),
    toggleProblem: () => (compact ? setPane(togglePane(pane, 'problem')) : problemPanel.toggle()),
    toggleConsole: () => (compact ? setPane(togglePane(pane, 'console')) : toggleConsole()),
    toggleChat: () => (compact ? setPane(togglePane(pane, 'chat')) : chatPanel.toggle()),
    focusChat: () => {
      if (compact) setPane('chat');
      else chatPanel.show();
      requestAnimationFrame(() => chatRef.current?.focus());
    },
    focusEditor: () => {
      setView('code');
      if (compact) {
        setPane('code');
        requestAnimationFrame(() => editorRef.current?.focus());
      } else editorRef.current?.focus();
    },
    toggleMic: () => chatRef.current?.toggleMic(),
    settings: () => setDialog('settings'),
    shortcuts: () => setDialog('shortcuts'),
  };
  useShortcuts(handlers);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const editorCommands = useMemo<EditorCommand[]>(
    () =>
      SHORTCUTS.filter((s) => s.inEditor).map((s) => ({
        keys: s.keys,
        run: () => handlersRef.current[s.id]?.(),
      })),
    [],
  );

  useBlurTelemetry();
  useProblemNews(() => (compact ? setPane('problem') : problemPanel.show()));
  const problemSlug = state.pad.problemSlug;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the history of one problem's code must not be undone into another's
  useEffect(() => {
    if (!collab) return;
    for (const l of LANGUAGES) undoManagerOf(collab.doc.getText(YDOC.code(l))).clear();
    return () => void toast.dismiss(RESET_TOAST);
  }, [collab, problemSlug]);

  const viewTab = (v: 'code' | 'board') =>
    cn(
      'flex items-center gap-1.5 border-r border-border px-3 text-sm',
      view === v
        ? 'bg-editor font-medium text-fg shadow-[inset_0_2px_0_var(--accent)]'
        : 'text-fg-muted hover:text-fg',
    );

  const problemContent = <ProblemPanel onChangeProblem={() => setDialog('problem')} />;
  const editorContent = (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex shrink-0 items-center gap-2 border-b border-border bg-surface pr-2',
          compact ? 'h-10' : '@container/toolbar h-9',
        )}
      >
        <div className="flex h-full items-stretch" role="tablist" aria-label="Editor view">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'code'}
            onClick={() => setView('code')}
            className={viewTab('code')}
          >
            <FileCode2Icon className="size-3.5" aria-hidden /> {LANG_FILE[lang]}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'board'}
            onClick={() => {
              setView('board');
              setBoardOpened(true);
            }}
            className={viewTab('board')}
          >
            <PenToolIcon className={compact ? 'size-4' : 'size-3.5'} aria-hidden />{' '}
            <span className={compact ? 'max-[400px]:sr-only' : NARROW_ICON_ONLY}>Whiteboard</span>
          </button>
        </div>
        {view === 'code' && (
          <>
            <Select
              value={lang}
              onValueChange={(v) => void setLanguage(v as Language)}
              disabled={readOnly || languages.length < 2}
            >
              <SelectTrigger
                className={cn('text-xs', compact ? 'h-8 w-24 min-w-0' : 'h-7 w-28')}
                aria-label="Language"
                title={
                  languages.length < LANGUAGES.length
                    ? `This problem can only be solved in ${languages.map((l) => LANG_LABEL[l]).join(' or ')}`
                    : undefined
                }
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {languages.map((l) => (
                  <SelectItem key={l} value={l}>
                    {LANG_LABEL[l]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!readOnly && (
              <Tooltip label="Reset to starter code">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Reset to starter code"
                  onClick={() => setDialog('reset')}
                  className={cn(compact && 'size-9')}
                >
                  <RotateCcwIcon />
                </Button>
              </Tooltip>
            )}
          </>
        )}
        {!compact && (
          <div className="ml-auto">
            <RunButtons onRun={run} onTests={runTests} onSubmit={submit} />
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1">
        <CodeEditor
          ref={editorRef}
          className={cn('absolute inset-0', view !== 'code' && 'invisible')}
          padId={state.pad.id}
          getTicket={pad.getTicket}
          collab={collab}
          synced={pad.synced}
          language={lang}
          readOnly={readOnly}
          settings={editorSettings}
          commands={editorCommands}
          diagnosticsRun={latestFinished}
          onPaste={(chars) => chars > 0 && watched && telemetry('paste', chars)}
          onCursor={(line, col) => setCursor({ line, col })}
          nameOf={(id) => state.members.find((m) => m.userId === id)?.name}
          compact={compact}
        />
        {boardOpened && (
          <div className="absolute inset-0" hidden={view !== 'board'}>
            <Whiteboard active={view === 'board'} />
          </div>
        )}
      </div>
      {compact &&
        (keyboard && view === 'code' && !readOnly ? (
          <KeyRow onKey={(k) => editorRef.current?.press(k)} />
        ) : (
          <CompactRunButtons onRun={run} onTests={runTests} onSubmit={submit} />
        ))}
    </div>
  );
  const consoleContent = (
    <ConsolePanel
      cs={cs}
      onOpen={() => consolePanel.current?.expand()}
      onRunCustom={runCustom}
      onJump={(line, col) => {
        setView('code');
        if (compact) {
          setPane('code');
          requestAnimationFrame(() => {
            editorRef.current?.layout();
            editorRef.current?.revealLine(line, col ?? 1);
          });
        } else editorRef.current?.revealLine(line, col ?? 1);
      }}
    />
  );
  const chatContent = pad.isRoom ? <RoomSidePanel ref={chatRef} /> : <ChatPanel ref={chatRef} />;
  const nodes: Record<Pane, HTMLDivElement | null> = {
    problem: problemNode,
    code: editorNode,
    console: consoleNode,
    chat: chatNode,
  };

  return (
    <div
      className={cn(
        'flex h-dvh flex-col overflow-hidden bg-bg',
        compact
          ? 'fixed inset-x-0 top-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]'
          : 'relative',
      )}
      style={keyboard ? { top: keyboard.top, height: keyboard.height } : undefined}
    >
      <TopBar
        onSettings={() => setDialog('settings')}
        onShortcuts={() => setDialog('shortcuts')}
        onEnd={() => setDialog('end')}
        onShare={() => setDialog('share')}
        panels={[
          { name: 'Problem', Icon: FileTextIcon, panel: problemPanel, shortcut: 'Mod+B' },
          {
            name: 'Chat',
            Icon: MessagesSquareIcon,
            panel: chatPanel,
            shortcut: 'Mod+Alt+B',
            unread: unread.chat,
          },
        ]}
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
            id="ipp-pad-main"
            className="min-h-0 flex-1"
            defaultLayout={mainLayout.defaultLayout}
            onLayoutChanged={mainLayout.onLayoutChanged}
          >
            <Panel id="problem" defaultSize="25%" minSize="200px" {...problemPanel.props}>
              <PortalSlot node={problemNode} className="h-full" />
            </Panel>
            <ResizeHandle />
            {/* The least the toolbar fits in without its labels: Submit must never be clipped. */}
            <Panel id="center" minSize="490px" defaultSize="50%">
              <Group
                orientation="vertical"
                id="ipp-pad-center"
                defaultLayout={centerLayout.defaultLayout}
                onLayoutChanged={centerLayout.onLayoutChanged}
              >
                <Panel id="editor" minSize="120px" defaultSize="64%">
                  <PortalSlot node={editorNode} className="h-full" />
                </Panel>
                <ResizeHandle vertical />
                <Panel
                  id="console"
                  panelRef={consolePanel}
                  defaultSize="36%"
                  minSize="120px"
                  collapsible
                  collapsedSize={36}
                >
                  <PortalSlot node={consoleNode} className="h-full" />
                </Panel>
              </Group>
            </Panel>
            <ResizeHandle />
            <Panel id="chat" defaultSize="25%" minSize="260px" {...chatPanel.props}>
              <PortalSlot node={chatNode} className="h-full" />
            </Panel>
          </Group>
        ) : (
          <div className="relative min-h-0 flex-1" data-testid="pad-panes">
            {PANES.map((p) => (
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
        {desktop ? (
          <StatusBar cursor={cursor} />
        ) : (
          !keyboard && (
            <PaneTabs
              pane={pane}
              onPane={setPane}
              tabs={[
                { id: 'problem', label: 'Problem', Icon: FileTextIcon },
                { id: 'code', label: 'Code', Icon: CodeXmlIcon },
                {
                  id: 'console',
                  label: 'Console',
                  Icon: SquareTerminalIcon,
                  busy: Boolean(running),
                  mark: unread.console && { testId: 'console-unread', spoken: 'new result' },
                },
                {
                  id: 'chat',
                  label: pad.isRoom && pad.isHost ? 'Chat & notes' : 'Chat',
                  Icon: MessagesSquareIcon,
                  count: unread.chat,
                },
              ]}
            />
          )
        )}

        {problemNode && createPortal(problemContent, problemNode, 'problem')}
        {editorNode && createPortal(editorContent, editorNode, 'editor')}
        {consoleNode && createPortal(consoleContent, consoleNode, 'console')}
        {chatNode && createPortal(chatContent, chatNode, 'chat')}

        <SettingsDialog
          open={dialog === 'settings'}
          onOpenChange={(o) => setDialog(o ? 'settings' : null)}
          compact={compact}
        />
        <ShortcutsDialog
          open={dialog === 'shortcuts'}
          onOpenChange={(o) => setDialog(o ? 'shortcuts' : null)}
        />
        {compact && (
          <ShareDialog
            open={dialog === 'share'}
            onOpenChange={(o) => setDialog(o ? 'share' : null)}
          />
        )}
        <ResetDialog
          open={dialog === 'reset'}
          onOpenChange={(o) => setDialog(o ? 'reset' : null)}
          onConfirm={() => {
            const starter = problem ? problem.scaffolds[lang] : BLANK_SCAFFOLDS[lang];
            if (starter === undefined) return;
            const undo = editorRef.current?.replaceAll(starter);
            if (undo)
              toast.message('Code reset', {
                id: RESET_TOAST,
                duration: 15_000,
                // Below, it would lie over a phone's run buttons and tab bar.
                position: compact ? 'top-center' : undefined,
                action: { label: 'Undo', onClick: undo },
              });
          }}
          // Not on a phone, where the focus would bring up the keyboard over the code.
          onReset={() => !compact && editorRef.current?.focus()}
        />
        {pad.isHost && (
          <ChangeProblemDialog
            open={dialog === 'problem'}
            onOpenChange={(o) => setDialog(o ? 'problem' : null)}
          />
        )}
        <EndDialog
          open={dialog === 'end'}
          onOpenChange={(o) => setDialog(o ? 'end' : null)}
          onSubmit={submit}
          onEnded={() =>
            router.push(
              soloDetail(state)
                ? soloHome({ pad: state.pad, assessment: pad.assessment }).href
                : `/pads/${state.pad.id}/report`,
            )
          }
        />
      </main>
    </div>
  );
}
