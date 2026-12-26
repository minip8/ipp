'use client';
/**
 * Saves finished game and drill runs. A run is kept in the browser until the server has stored
 * it, so neither the next run, a lost connection nor a session that ended loses it: what is left
 * is sent again when a page that uses this opens, on reconnecting and on signing in again.
 */
import type { RecordDrillRunResponse, RecordMinigameRunResponse } from '@ipp/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { RotateCwIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { ApiRequestError, api, errorMessage } from '@/lib/api';
import { plural } from '@/lib/format';
import { useOnline } from '@/lib/online';
import { qk, useMe } from '@/lib/queries';
import { useSessionEnded } from '@/lib/session';
import { cn } from '@/lib/utils';
import {
  deliveryOf,
  dropUnsaved,
  isUnsavedKey,
  keepUnsaved,
  type UnsavedRun,
  unsavedRuns,
  verdictOf,
} from './unsaved';

type Stored = RecordMinigameRunResponse | RecordDrillRunResponse;

export type SaveState =
  | { status: 'pending' }
  | { status: 'saved'; data: Stored }
  | { status: 'failed'; error: unknown; refused: boolean };

const PENDING: SaveState = { status: 'pending' };

const statusOf = (e: unknown) => (e instanceof ApiRequestError ? e.status : 0);

function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

const post = (r: UnsavedRun): Promise<Stored> =>
  r.run.kind === 'game'
    ? api.recordMinigameRun({ ...r.run.body, delivery: deliveryOf(r) })
    : api.recordDrillRun({ ...r.run.body, delivery: deliveryOf(r) });

export interface RunSaver {
  /** Keeps a run that has just ended and sends it. */
  save(run: UnsavedRun['run']): void;
  /** Sends the last run given to `save` again, and every other one that waits. */
  retry(): void;
  /** Of the last run given to `save`. */
  state: SaveState;
  waiting: number;
  /** How many the server has refused since the page opened. */
  refused: number;
  sending: boolean;
}

export function useRunSaver(): RunSaver {
  const qc = useQueryClient();
  const userId = useMe().data?.id;
  const online = useOnline();
  const signedOut = useSessionEnded();
  const [state, setState] = useState<SaveState>(PENDING);
  const [waiting, setWaiting] = useState(0);
  const [sending, setSending] = useState(false);
  const [refusals, setRefusals] = useState(0);
  const last = useRef<UnsavedRun | null>(null);
  const busy = useRef(false);
  const later = useRef(0);

  const count = useCallback(() => setWaiting(userId ? unsavedRuns(userId).length : 0), [userId]);

  const flush = useCallback(async () => {
    if (!userId || busy.current) return;
    window.clearTimeout(later.current);
    busy.current = true;
    const tried = new Set<string>();
    // Read again each time: a run may end while an earlier one is on its way.
    const next = () => unsavedRuns(userId).find((r) => !tried.has(r.clientId));
    for (let run = next(); run; run = next()) {
      setSending(true);
      tried.add(run.clientId);
      const isLast = () => last.current?.clientId === run?.clientId;
      if (isLast()) setState(PENDING);
      try {
        const data = await post(run);
        dropUnsaved(run);
        if (isLast()) setState({ status: 'saved', data });
        if (run.run.kind === 'drill') void qc.invalidateQueries({ queryKey: qk.drillRuns });
        else {
          void qc.invalidateQueries({ queryKey: qk.minigameRuns(run.run.body.game) });
          void qc.invalidateQueries({ queryKey: qk.minigames, exact: true });
        }
      } catch (error) {
        const verdict = verdictOf(statusOf(error));
        const refused = verdict === 'refused';
        if (refused) {
          dropUnsaved(run);
          setRefusals((n) => n + 1);
        }
        if (isLast()) setState({ status: 'failed', error, refused });
        else if (refused) toast.error(`An earlier run could not be saved: ${errorMessage(error)}`);
        if (verdict === 'blocked') {
          // Those behind it would meet the same answer.
          setState((s) => (s === PENDING ? { status: 'failed', error, refused: false } : s));
          const wait = error instanceof ApiRequestError ? error.retryAfter : undefined;
          if (wait) later.current = window.setTimeout(() => void flush(), wait * 1000);
          break;
        }
      }
      count();
    }
    busy.current = false;
    setSending(false);
    count();
  }, [userId, qc, count]);

  useEffect(() => {
    count();
    if (online && !signedOut) void flush();
  }, [online, signedOut, flush, count]);
  useEffect(() => () => window.clearTimeout(later.current), []);
  useEffect(() => {
    // Another tab has kept or sent some.
    const onStorage = (e: StorageEvent) => {
      if (userId && isUnsavedKey(e.key, userId)) count();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId, count]);

  const send = (run: UnsavedRun) => {
    last.current = run;
    keepUnsaved(run);
    setState(PENDING);
    count();
    void flush();
  };
  return {
    save: (run) => {
      if (userId) send({ clientId: newId(), userId, finishedAt: Date.now(), run });
    },
    retry: () => {
      // Another tab may have sent it: storing it again changes nothing, and tells this one.
      if (last.current && state.status === 'failed' && !state.refused) send(last.current);
      else void flush();
    },
    state,
    waiting,
    refused: refusals,
    sending,
  };
}

const FAILED =
  'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-bad/30 bg-bad-soft px-3 py-2 text-sm text-bad-text';

/** Where a run that is not saved (yet) stands, on its results. */
export function SaveNote({ saver }: { saver: RunSaver }) {
  const online = useOnline();
  const { state } = saver;
  if (state.status === 'saved') return null;
  if (state.status === 'pending')
    return (
      <p className="flex items-center gap-2 text-sm text-fg-muted" role="status">
        <Spinner className="size-3.5" />
        Saving to your history…
      </p>
    );
  if (state.refused)
    return (
      <p role="alert" className={FAILED}>
        This run could not be saved: {errorMessage(state.error)}
      </p>
    );
  if (!online)
    return (
      <p role="status" className="text-sm text-warn-text">
        You are offline: this run will be saved when you reconnect.
      </p>
    );
  if (statusOf(state.error) === 401)
    return (
      <p role="status" className="text-sm text-warn-text">
        You are signed out: this run will be saved when you sign in again.
      </p>
    );
  return (
    <div role="alert" className={FAILED}>
      <span className="min-w-0 flex-1">This run was not saved: {errorMessage(state.error)}</span>
      <Button size="sm" variant="secondary" onClick={saver.retry}>
        <RotateCwIcon />
        Try again
      </Button>
    </div>
  );
}

/** The runs still waiting, where no results are shown. */
export function UnsavedRuns({ saver, className }: { saver: RunSaver; className?: string }) {
  if (saver.waiting === 0) return null;
  const runs = plural(saver.waiting, 'run');
  return (
    <p
      role="status"
      data-testid="unsaved-runs"
      className={cn('flex min-h-7 items-center gap-2 text-sm text-warn-text', className)}
    >
      {saver.sending ? (
        <>
          <Spinner className="size-3.5" /> Saving {runs}…
        </>
      ) : (
        <>
          {runs} not saved
          <Button size="sm" variant="secondary" onClick={saver.retry}>
            <RotateCwIcon />
            Try again
          </Button>
        </>
      )}
    </p>
  );
}
