import { HocuspocusProvider } from '@hocuspocus/provider';
import { YDOC } from '@ipp/contracts';
import * as Y from 'yjs';
import { wsBaseUrl } from '@/lib/env';
import type { PresenceUser } from './editor/binding';

export type CollabStatus = 'connecting' | 'connected' | 'disconnected' | 'denied';

/** Of the user's own edits: `unsaved` is `saving` with nobody there to save them. */
export type SaveState = 'saved' | 'saving' | 'unsaved';

export const saveStateOf = (dirty: boolean, status: CollabStatus): SaveState =>
  !dirty ? 'saved' : status === 'connected' ? 'saving' : 'unsaved';

const backoffMs = (attempt: number) =>
  Math.min(15_000, 500 * 2 ** attempt) * (0.5 + Math.random() / 2);

/**
 * The shared editor document over Hocuspocus. The single-use ws ticket is the Hocuspocus token,
 * fetched fresh for every (re)connect.
 */
export function createCollab(opts: {
  padId: string;
  getTicket: () => Promise<string>;
  user: PresenceUser;
  onStatus: (s: CollabStatus) => void;
  onSynced: (synced: boolean) => void;
  /** Whether a failed ticket request means no access, rather than a server out of reach. */
  isRefused: (err: unknown) => boolean;
}) {
  const doc = new Y.Doc();
  // The provider treats any failure to get a token as a refusal and never tries again, so waiting
  // for a ticket happens in here. `link` tells a wait that its socket is gone.
  let link = 0;
  let refused = false;
  let refusals = 0;
  let reopenTimer: ReturnType<typeof setTimeout> | undefined;
  const ticket = async (): Promise<string> => {
    const mine = ++link;
    for (let attempt = 0; mine === link; attempt++) {
      try {
        const t = await opts.getTicket();
        if (mine === link) return t;
      } catch (err) {
        if (mine !== link) break;
        if (opts.isRefused(err)) {
          refused = true;
          throw err;
        }
        opts.onStatus('disconnected');
        await new Promise((r) => setTimeout(r, backoffMs(attempt)));
      }
    }
    return new Promise(() => {});
  };
  let dirty = false;
  const listeners = new Set<() => void>();
  const setDirty = (d: boolean) => {
    if (d === dirty) return;
    dirty = d;
    for (const l of listeners) l();
  };
  const provider = new HocuspocusProvider({
    url: `${wsBaseUrl()}/collab`,
    name: YDOC.name(opts.padId),
    document: doc,
    token: ticket,
    // An open socket is not a connection yet: the ticket may be refused, or not to be had.
    onStatus: ({ status }) => {
      if (!refused && status !== 'connected') opts.onStatus(status as CollabStatus);
    },
    onAuthenticated: () => {
      refusals = 0;
      opts.onStatus('connected');
    },
    onClose: () => {
      link++;
    },
    onSynced: ({ state }) => opts.onSynced(state),
    onAuthenticationFailed: ({ reason }) => {
      if (refused || reason === 'forbidden') {
        refused = true;
        opts.onStatus('denied');
        provider.disconnect();
        return;
      }
      // The ticket was too old or used already: a new one may do.
      opts.onStatus('disconnected');
      clearTimeout(reopenTimer);
      reopenTimer = setTimeout(reopen, backoffMs(refusals++));
    },
    // The provider also counts its own handshake, so only a count of 0 says anything about edits.
    onUnsyncedChanges: ({ number }) => {
      if (number === 0) setDirty(false);
    },
  });
  doc.on('update', (_: Uint8Array, origin: unknown) => {
    if (origin !== provider) setDirty(true);
  });
  provider.setAwarenessField('user', opts.user);

  function reopen() {
    clearTimeout(reopenTimer);
    link++;
    refused = false;
    const socket = provider.configuration.websocketProvider;
    // `connect` does nothing on an open socket, and a dead one stays open for a long time.
    if (socket.status === 'connected') {
      socket.shouldConnect = true;
      provider.onClose();
      socket.onClose({ event: { code: 4408, reason: 'reopen' } as CloseEvent });
    }
    void provider.connect();
  }

  return {
    doc,
    provider,
    awareness: provider.awareness,
    /**
     * Whether there are edits of this browser that the server has not confirmed. A store of its
     * own: it changes twice per key, which must not render the whole pad.
     */
    isDirty: () => dirty,
    onDirtyChange(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    reopen,
    destroy() {
      link++;
      clearTimeout(reopenTimer);
      provider.destroy();
      doc.destroy();
    },
  };
}

export type Collab = ReturnType<typeof createCollab>;

const PRESENCE_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
];
export function colorFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return PRESENCE_COLORS[Math.abs(h) % PRESENCE_COLORS.length] as string;
}
