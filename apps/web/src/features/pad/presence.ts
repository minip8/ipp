import { useEffect, useMemo, useState } from 'react';
import type { PresenceUser } from './editor/binding';
import { usePad } from './session';
import { presenceUser } from './yjs-guards';

const same = (a: PresenceUser[], b: PresenceUser[]) =>
  a.length === b.length &&
  a.every((u, i) => u.userId === b[i]?.userId && u.name === b[i]?.name && u.color === b[i]?.color);

/**
 * The others who have the pad open now. While this browser is disconnected it cannot know, and
 * keeps the last answer.
 */
export function usePresence(): { here: PresenceUser[]; known: boolean } {
  const { collab, collabStatus, synced, me, state } = usePad();
  const [here, setHere] = useState<PresenceUser[]>([]);
  const known = collabStatus === 'connected' && synced;
  useEffect(() => {
    const aw = collab?.awareness;
    if (!aw || !known) return;
    const update = () => {
      const seen = new Map<string, PresenceUser>();
      aw.getStates().forEach((s, id) => {
        const u = presenceUser(s.user);
        if (!u || id === aw.clientID || u.userId === me.id) return;
        seen.set(u.userId ?? String(id), u);
      });
      const next = [...seen.values()];
      setHere((prev) => (same(prev, next) ? prev : next));
    };
    update();
    aw.on('change', update);
    return () => aw.off('change', update);
  }, [collab, known, me.id]);
  // Only the user id in awareness is checked by the server, so the name comes from the member list.
  const { members } = state;
  const named = useMemo(
    () =>
      here.map((u) => {
        const name = members.find((m) => m.userId === u.userId)?.name;
        return name === undefined || name === u.name ? u : { ...u, name };
      }),
    [here, members],
  );
  return { here: named, known };
}
