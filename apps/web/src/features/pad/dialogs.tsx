'use client';
import {
  CheckIcon,
  CopyIcon,
  EyeIcon,
  KeyboardIcon,
  LinkIcon,
  MonitorIcon,
  MoonIcon,
  RefreshCwIcon,
  Share2Icon,
  SunIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { LANG_LABEL, RunVerdictBadge } from '@/components/domain';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Kbd } from '@/components/ui/kbd';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Segmented } from '@/components/ui/segmented';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { soloDetail } from '@/features/problem/logic';
import { isHosted, roundProgress } from '@/features/quant-pad/logic';
import { hostedEndNote } from '@/features/quant-room/logic';
import { formatDuration } from '@/lib/format';
import { serverNow } from '@/lib/server-clock';
import { cn } from '@/lib/utils';
import {
  type EditorSettings,
  savedEditorSettingKeys,
  updateEditorSettings,
  useEditorSettings,
} from './editor/settings';
import { touchEditorSettings } from './layout';
import { usePad } from './session';
import { SHORTCUTS } from './shortcuts';
import { useStage } from './stage';
import { unsubmitted } from './state';

function SettingRow({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-2.5">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {hint && <p className="text-xs text-fg-muted">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function SettingsDialog({
  open,
  onOpenChange,
  compact = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  compact?: boolean;
}) {
  const stored = useEditorSettings();
  const s = useMemo(
    () => (compact ? touchEditorSettings(stored, savedEditorSettingKeys()) : stored),
    [compact, stored],
  );
  const { theme, setTheme } = useTheme();
  const set = (patch: Partial<EditorSettings>) => updateEditorSettings(patch);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editor settings</DialogTitle>
          <DialogDescription>Saved in this browser for every pad.</DialogDescription>
        </DialogHeader>
        <DialogBody className="divide-y divide-border pb-4">
          <SettingRow label="Theme">
            <Segmented
              aria-label="Theme"
              size="sm"
              value={(theme as 'light' | 'dark' | 'system') ?? 'system'}
              onValueChange={setTheme}
              options={[
                { value: 'light', label: <SunIcon className="size-3.5" aria-label="Light" /> },
                { value: 'dark', label: <MoonIcon className="size-3.5" aria-label="Dark" /> },
                {
                  value: 'system',
                  label: <MonitorIcon className="size-3.5" aria-label="System" />,
                },
              ]}
            />
          </SettingRow>
          <SettingRow label="Font size">
            <div className="flex items-center gap-1">
              <Button
                size="icon-xs"
                variant="secondary"
                aria-label="Smaller font"
                disabled={s.fontSize <= 10}
                onClick={() => set({ fontSize: s.fontSize - 1 })}
              >
                −
              </Button>
              <output className="w-10 text-center text-sm tabular" aria-live="polite">
                {s.fontSize}px
              </output>
              <Button
                size="icon-xs"
                variant="secondary"
                aria-label="Larger font"
                disabled={s.fontSize >= 24}
                onClick={() => set({ fontSize: s.fontSize + 1 })}
              >
                +
              </Button>
            </div>
          </SettingRow>
          <SettingRow label="Tab size">
            <Segmented
              aria-label="Tab size"
              size="sm"
              value={String(s.tabSize)}
              onValueChange={(v) => set({ tabSize: Number(v) as 2 | 4 | 8 })}
              options={[
                { value: '2', label: '2' },
                { value: '4', label: '4' },
                { value: '8', label: '8' },
              ]}
            />
          </SettingRow>
          <SettingRow
            label="Key bindings"
            hint={s.keymap === 'vim' ? 'Mode shows in the bar under the editor.' : undefined}
          >
            <Segmented
              aria-label="Key bindings"
              size="sm"
              value={s.keymap}
              onValueChange={(keymap) => set({ keymap })}
              options={[
                { value: 'standard', label: 'Standard' },
                { value: 'vim', label: 'Vim' },
                { value: 'emacs', label: 'Emacs' },
              ]}
            />
          </SettingRow>
          <SettingRow
            label="Autocomplete"
            hint="Members, functions and parameters as you type. In Java, words from the file."
            htmlFor="set-ac"
          >
            <Switch
              id="set-ac"
              checked={s.autocomplete}
              onCheckedChange={(autocomplete) => set({ autocomplete })}
            />
          </SettingRow>
          <SettingRow
            label="Live errors"
            hint="Underline mistakes as you type, in C++ and Python."
            htmlFor="set-errors"
          >
            <Switch
              id="set-errors"
              checked={s.liveErrors}
              onCheckedChange={(liveErrors) => set({ liveErrors })}
            />
          </SettingRow>
          <SettingRow label="Word wrap" htmlFor="set-wrap">
            <Switch
              id="set-wrap"
              checked={s.wordWrap}
              onCheckedChange={(wordWrap) => set({ wordWrap })}
            />
          </SettingRow>
          <SettingRow label="Relative line numbers" htmlFor="set-rel">
            <Switch
              id="set-rel"
              checked={s.lineNumbers === 'relative'}
              onCheckedChange={(on) => set({ lineNumbers: on ? 'relative' : 'on' })}
            />
          </SettingRow>
          <SettingRow label="Minimap" htmlFor="set-mini">
            <Switch
              id="set-mini"
              checked={s.minimap}
              onCheckedChange={(minimap) => set({ minimap })}
            />
          </SettingRow>
          <SettingRow label="Font ligatures" htmlFor="set-lig">
            <Switch
              id="set-lig"
              checked={s.ligatures}
              onCheckedChange={(ligatures) => set({ ligatures })}
            />
          </SettingRow>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const groups = ['Code', 'Interviewer', 'Layout', 'General'] as const;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyboardIcon className="size-4 text-fg-muted" /> Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            These work in the editor too, unless marked otherwise.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-x-8 gap-y-5 pb-5 sm:grid-cols-2">
          {groups.map((g) => (
            <section key={g}>
              <h3 className="mb-1.5 text-2xs font-medium tracking-wider text-fg-subtle uppercase">
                {g}
              </h3>
              <ul className="space-y-0.5">
                {SHORTCUTS.filter((s) => s.group === g).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-1 text-sm">
                    <span className="text-fg">
                      {s.label}
                      {!s.inEditor && <span className="text-fg-subtle"> (outside the editor)</span>}
                    </span>
                    <Kbd keys={s.keys} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className="sm:col-span-2">
            <h3 className="mb-1.5 text-2xs font-medium tracking-wider text-fg-subtle uppercase">
              In the editor
            </h3>
            <ul className="grid gap-x-8 gap-y-0.5 sm:grid-cols-2">
              {[
                ['Command palette', 'F1'],
                ['Toggle comment', 'Mod+/'],
                ['Find', 'Mod+F'],
                ['Multi-cursor at next match', 'Mod+D'],
                ['Undo', 'Mod+Z'],
                ['Redo', 'Mod+Shift+Z'],
              ].map(([l, k]) => (
                <li key={l} className="flex items-center justify-between gap-3 py-1 text-sm">
                  <span>{l}</span>
                  <Kbd keys={k as string} />
                </li>
              ))}
            </ul>
          </section>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function shareText(isRoom: boolean, quant: boolean) {
  if (quant)
    return isRoom
      ? 'Anyone with this link can join as a candidate: they type their name, no account needed. They can use the scratchpad, whiteboard and chat. Your notes, the answers and the report stay with you.'
      : 'Anyone signed in with this link can join and use the scratchpad, whiteboard and chat. Share it with a friend or a mentor.';
  return isRoom
    ? 'Anyone with this link can join as a candidate: they type their name, no account needed. They can edit the code, run it and chat. Your notes, the solution and the report stay with you.'
    : 'Anyone signed in with this link can join, edit the code and chat. Share it with a friend playing interviewer, or a mentor.';
}

export const inviteUrl = (token: string) => `${window.location.origin}/join/${token}`;

/** The phone's own share sheet; null where there is none, or a mouse and a clipboard do better. */
export function useNativeShare(): ((token: string) => void) | null {
  const [offered, setOffered] = useState(false);
  useEffect(() => {
    setOffered(
      typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches,
    );
  }, []);
  return offered
    ? (token) =>
        // Rejects when the reader closes the sheet, which needs no answer.
        void navigator
          .share({ title: 'interview++ invitation', url: inviteUrl(token) })
          .catch(() => {})
    : null;
}

function NewLink() {
  const { state, replaceInvite } = usePad();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!asking)
    return (
      <Button
        size="xs"
        variant="ghost"
        className="-ml-2 max-lg:h-9"
        onClick={() => setAsking(true)}
      >
        <RefreshCwIcon /> New link
      </Button>
    );
  return (
    <div>
      <p className="text-xs text-fg-muted">
        {state.pad.observerToken
          ? 'Both links you have sent stop working at once.'
          : 'The link you have sent stops working at once.'}{' '}
        People already in the room stay in.
      </p>
      <div className="mt-2 flex gap-2">
        <Button
          size="xs"
          className="max-lg:h-9"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await replaceInvite();
            setBusy(false);
            if (ok) {
              setAsking(false);
              toast.success('New link ready');
            }
          }}
        >
          {busy && <Spinner />} Replace the link
        </Button>
        <Button
          size="xs"
          variant="ghost"
          className="max-lg:h-9"
          disabled={busy}
          onClick={() => setAsking(false)}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}

function LinkField({
  id,
  label,
  token,
  copyFailed = false,
}: {
  id: string;
  label: string;
  token: string | null | undefined;
  copyFailed?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(copyFailed);
  const field = useRef<HTMLInputElement>(null);
  const share = useNativeShare();
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (token) setUrl(inviteUrl(token));
  }, [token]);
  useEffect(() => {
    if (failed && url) field.current?.select();
  }, [failed, url]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setFailed(true);
      field.current?.select();
    }
  };
  return (
    <div className="mt-3 space-y-2">
      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          ref={field}
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          aria-describedby={failed ? `${id}-hint` : undefined}
          className="h-8 min-w-0 flex-1 rounded-md border border-border-strong bg-surface-2 px-2 font-mono text-xs text-fg-muted outline-none focus-visible:border-accent max-lg:h-10 max-lg:text-base"
        />
        <Button
          size="sm"
          variant={copied ? 'secondary' : 'primary'}
          onClick={copy}
          className="w-24 max-lg:h-10"
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      {failed && (
        <p id={`${id}-hint`} role="alert" className="text-xs text-fg-muted">
          Your browser did not allow copying. Copy it from here.
        </p>
      )}
      {share && token && (
        <Button className="w-full max-lg:h-10" onClick={() => share(token)}>
          <Share2Icon /> Share…
        </Button>
      )}
    </div>
  );
}

/** A second link: whoever opens it watches. Made when it is first asked for. */
function ObserverLink() {
  const { state, inviteObservers } = usePad();
  const [busy, setBusy] = useState(false);
  const token = state.pad.observerToken;
  return (
    <div className="mt-3 border-t border-border pt-3">
      <p className="text-sm font-medium">Invite an observer</p>
      <p className="mt-1 text-xs text-fg-muted">
        For a second interviewer or someone watching. They see the interview and can chat, but not
        type, run code or see your notes and the solution.
      </p>
      {token ? (
        <LinkField id="observer-url" label="Observer link" token={token} />
      ) : (
        <Button
          size="sm"
          className="mt-2 max-lg:h-10"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await inviteObservers();
            setBusy(false);
          }}
        >
          {busy ? <Spinner /> : <EyeIcon />} Get an observer link
        </Button>
      )}
    </div>
  );
}

function ShareLinks({ copyFailed }: { copyFailed?: boolean }) {
  const { state, isHost } = usePad();
  return (
    <>
      <LinkField
        id="share-url"
        label="Share link"
        token={state.pad.shareToken}
        copyFailed={copyFailed}
      />
      {isHost && <ObserverLink />}
      {isHost && (
        <div className="mt-2">
          <NewLink />
        </div>
      )}
    </>
  );
}

export function SharePopover({ children }: { children: React.ReactNode }) {
  const { state, isRoom } = usePad();
  if (!state.pad.shareToken) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="end" className="w-96 max-w-[calc(100vw-1rem)]">
        <p className="flex items-center gap-2 text-sm font-medium">
          <LinkIcon className="size-4 text-fg-muted" />{' '}
          {isRoom ? 'Invite your candidate' : 'Invite a collaborator'}
        </p>
        <p className="mt-1 text-xs text-fg-muted">
          {shareText(isRoom, state.pad.format === 'quant')}
        </p>
        <ShareLinks />
      </PopoverContent>
    </Popover>
  );
}

export function ShareDialog({
  open,
  onOpenChange,
  copyFailed,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** Opened because the link could not be copied. */
  copyFailed?: boolean;
}) {
  const { state, isRoom } = usePad();
  if (!state.pad.shareToken) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isRoom ? 'Invite your candidate' : 'Invite a collaborator'}</DialogTitle>
          <DialogDescription>{shareText(isRoom, state.pad.format === 'quant')}</DialogDescription>
        </DialogHeader>
        <DialogBody className="pb-5">
          <ShareLinks copyFailed={copyFailed} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function ResetDialog({
  open,
  onOpenChange,
  onConfirm,
  onReset,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onConfirm: () => void;
  /** Once the dialog has closed after a reset: the place to move the focus. */
  onReset: () => void;
}) {
  const { state } = usePad();
  const confirmed = useRef(false);
  const lang = LANG_LABEL[state.pad.language];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-sm"
        role="alertdialog"
        onCloseAutoFocus={(e) => {
          if (!confirmed.current) return;
          confirmed.current = false;
          e.preventDefault();
          onReset();
        }}
      >
        <DialogHeader>
          <DialogTitle>Reset {lang} to the starter code?</DialogTitle>
          <DialogDescription>
            Your {lang} code is replaced for everyone in this pad. Code in other languages is kept.
            You can undo this.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              confirmed.current = true;
              onConfirm();
              onOpenChange(false);
            }}
          >
            Reset code
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EndDialog({
  open,
  onOpenChange,
  onEnded,
  onSubmit,
  first = null,
  disabled = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onEnded: () => void;
  onSubmit?: () => void;
  /** What to do before ending, and what to say about it. Ending is called off when it fails. */
  first?: { note: string; form: React.ReactNode; run: () => Promise<boolean> } | null;
  disabled?: boolean;
}) {
  const { state, endPad, isRoom, assessment, source, synced, running } = usePad();
  const router = useRouter();
  const stage = useStage();
  const solo = soloDetail(state);
  const [busy, setBusy] = useState(false);
  const elapsed = state.pad.clockWaiting
    ? 0
    : (serverNow() - Date.parse(state.pad.startedAt)) / 1000;
  const submissions = state.runs.filter(
    (r) => r.mode === 'submit' && r.status === 'finished' && !r.cancelled,
  );
  const lastSubmit = submissions.at(-1);
  const accepted = submissions.some((r) => r.verdict === 'accepted');
  const submitting = running?.mode === 'submit';
  const { problem } = state;
  const left =
    open && synced && problem
      ? unsubmitted(state.runs, source(), problem.scaffolds[state.pad.language])
      : null;
  const round = state.round;
  const progress = round && roundProgress(round);
  const hosted = round !== null && isHosted(round);
  const tiles: [string, string][] = progress
    ? [
        ['Time', formatDuration(elapsed)],
        hosted
          ? ['Questions asked', String(progress.posed)]
          : ['Questions done', `${progress.closed} of ${progress.total}`],
        ['Hints', String(progress.hints)],
      ]
    : [
        ['Time', formatDuration(elapsed)],
        ['Runs', String(state.runs.length)],
        ['Submissions', String(submissions.length)],
      ];
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {stage?.hasNext
              ? 'End this stage?'
              : stage
                ? 'End the last stage?'
                : solo
                  ? assessment
                    ? 'Finish this problem?'
                    : 'Finish this attempt?'
                  : 'End the interview?'}
          </DialogTitle>
          <DialogDescription>
            {stage?.hasNext
              ? `Stage ${stage.interview.index + 1} of ${stage.interview.total} becomes read-only and its report is written. Next up: ${stage.nextSummary}, which you start when you are ready.`
              : stage
                ? 'This is the last stage of the interview: ending it ends the interview. Its page has the report of every stage and the overall result.'
                : isRoom
                  ? 'The room becomes read-only for everyone. The report, with the playback and your notes, is for you alone.'
                  : solo
                    ? assessment
                      ? 'You cannot change your answer to it after that. The other problems stay as they are, and the clock goes on.'
                      : 'The pad becomes read-only and is kept in your Practice history.'
                    : 'The pad becomes read-only for everyone and your report is generated.'}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-border bg-border text-center">
            {tiles.map(([k, v]) => (
              <div key={k} className="bg-surface px-3 py-2.5">
                <dt className="text-2xs text-fg-muted">{k}</dt>
                <dd className="mt-0.5 text-md font-semibold tabular">{v}</dd>
              </div>
            ))}
          </dl>
          {progress && round ? (
            <p className="mt-3 text-sm text-fg-muted" data-testid="end-round-note">
              {hosted
                ? (first?.note ?? hostedEndNote(round))
                : round.phase === 'finished'
                  ? 'The round is over. The report scores each answer and shows the solutions.'
                  : progress.closed < progress.posed
                    ? `Question ${progress.posed} is still open: ending now leaves it unfinished${progress.posed < progress.total ? ' and the rest unasked' : ''}. The report scores what you answered.`
                    : 'The round has not started yet. Ending now leaves every question unasked.'}
            </p>
          ) : (
            <div className="mt-3 text-sm">
              {submitting ? (
                <p className="text-fg-muted">A submission is still running.</p>
              ) : lastSubmit?.verdict ? (
                <p className="flex items-center gap-2">
                  Last submission <RunVerdictBadge verdict={lastSubmit.verdict} />
                </p>
              ) : isRoom ? (
                <p className="text-fg-muted">Nothing has been submitted on this problem.</p>
              ) : (
                <p className="text-fg-muted">
                  You have not submitted yet. Submitting runs the hidden tests
                  {solo ? '.' : ', and the result is part of your report.'}
                </p>
              )}
              {!accepted && submissions.length > 0 && (
                <p className="mt-1 text-fg-muted">No submission has passed every test yet.</p>
              )}
              {left === 'changed' && (
                <p className="mt-1 font-medium text-warn-text" data-testid="code-changed">
                  {isRoom ? 'The' : 'Your'} code has changed since that submission.
                </p>
              )}
            </div>
          )}
          {first?.form}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
            Keep going
          </Button>
          {left && onSubmit && (
            <Button
              disabled={busy || Boolean(running)}
              onClick={() => {
                onOpenChange(false);
                onSubmit();
              }}
            >
              Submit first
            </Button>
          )}
          <Button
            variant="primary"
            disabled={busy || disabled}
            className={cn(busy && 'cursor-wait')}
            onClick={async () => {
              setBusy(true);
              const ok = (!first || (await first.run())) && (await endPad());
              setBusy(false);
              if (ok) {
                onOpenChange(false);
                if (stage?.hasNext) return;
                if (stage) router.push(`/interviews/${stage.interview.id}`);
                else onEnded();
              }
            }}
          >
            {busy && <Spinner />}
            {stage?.hasNext
              ? 'End stage'
              : stage
                ? 'End and see the results'
                : solo
                  ? 'Finish'
                  : 'End and see report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
