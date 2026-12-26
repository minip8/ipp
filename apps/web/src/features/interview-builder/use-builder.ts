'use client';
import type { Track } from '@ipp/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type Builder,
  isBuilderKey,
  loadBuilder,
  saveBuilder,
  storedBuilder,
  takeDraft,
} from './selection';

/**
 * The builder's state, remembered in this browser and shared with the page's other tabs as far as
 * the custom draft goes. `catchUp` returns the state with the draft another tab may have stored;
 * call it before anything that could replace the draft, so that the user is asked about the one
 * they would lose. The storage event alone is not enough: a page restored by Back missed them.
 */
export function useBuilder(track: Track, initial: () => Builder) {
  // What was stored is noted when it is read, not in an effect: another tab may write before that
  // runs (the page can take a while to hydrate), and would be written over.
  const [first] = useState(() => {
    const raw = storedBuilder(track);
    const b = initial();
    const asStored = JSON.stringify(b) === JSON.stringify(loadBuilder(track, b.language));
    return { raw, b, saved: asStored ? b : null };
  });
  const [b, setB] = useState(first.b);
  const current = useRef(b);
  current.current = b;
  const seen = useRef(first.raw);
  const taken = useRef<Builder | null>(null);
  const saved = useRef(first.saved);

  const catchUp = useCallback((): Builder => {
    const x = current.current;
    const raw = storedBuilder(track);
    if (raw === seen.current) return x;
    seen.current = raw;
    // Nothing stored: the storage was cleared, or refuses writes. No tab discarded anything.
    if (raw === 'null') return x;
    const next = takeDraft(x, loadBuilder(track, x.language));
    if (next !== x) {
      taken.current = next;
      current.current = next;
      setB(next);
    }
    return next;
  }, [track]);

  useEffect(() => {
    // Writing back what was just read would make two tabs answer each other for ever.
    // Nor may a page write that opens with what was stored: another tab's edit reaches this one with
    // a delay, and would be written over. What a link chose is new, and kept.
    if (b === taken.current || catchUp() !== b || b === saved.current) return;
    saveBuilder(track, b);
    saved.current = b;
    seen.current = storedBuilder(track);
  }, [track, b, catchUp]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (isBuilderKey(e.key, track)) catchUp();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [track, catchUp]);

  return [b, setB, catchUp] as const;
}
