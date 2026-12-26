'use client';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { titleNews } from '@/features/pad/pad-title';
import { usePresence } from '@/features/pad/presence';
import { usePad } from '@/features/pad/session';
import { firstWatch, peopleOf, type RoomWatch, watchRoom } from './logic';

/** Says who arrives, comes back, drops or leaves. The toasts are a polite live region. */
export function RoomAnnouncements() {
  const { state, me, isRoom, readOnly } = usePad();
  const { here, known } = usePresence();
  const watch = useRef<RoomWatch | null>(null);
  const said = useRef<(string | number)[]>([]).current;
  const watching = isRoom && !readOnly && known;
  const { members } = state;
  useEffect(() => {
    if (!watching) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const now = Date.now();
      const others = peopleOf(members, here, me.id).filter((p) => p.userId !== me.id);
      const { next, news, lookAgainAt } = watchRoom(watch.current ?? firstWatch(now), others, now);
      watch.current = next;
      for (const text of news) {
        // At the top: below, it would lie over the chat box, or a phone's tab bar.
        said.push(toast.message(text, { position: 'top-center' }));
        titleNews(text);
      }
      if (lookAgainAt !== null) timer = setTimeout(look, Math.max(50, lookAgainAt - now));
    };
    look();
    return () => clearTimeout(timer);
  }, [watching, members, here, me.id, said]);
  // News of the room means nothing on the page that comes after it.
  useEffect(() => () => said.splice(0).forEach((id) => void toast.dismiss(id)), [said]);
  // What was seen before a break in this browser's own connection says nothing about the others.
  useEffect(() => {
    if (known) return;
    watch.current &&= { ...watch.current, dropped: new Map(), settledAt: null };
  }, [known]);
  return null;
}
