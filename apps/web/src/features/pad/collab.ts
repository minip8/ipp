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
}) {
  const doc = new Y.Doc();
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
    token: opts.getTicket,
    onStatus: ({ status }) => opts.onStatus(status as CollabStatus),
    onSynced: ({ state }) => opts.onSynced(state),
    onAuthenticationFailed: () => opts.onStatus('denied'),
    // The provider also counts its own handshake, so only a count of 0 says anything about edits.
    onUnsyncedChanges: ({ number }) => {
      if (number === 0) setDirty(false);
    },
  });
  doc.on('update', (_: Uint8Array, origin: unknown) => {
    if (origin !== provider) setDirty(true);
  });
  provider.setAwarenessField('user', opts.user);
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
    destroy() {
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
