'use client';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

const SETTLE_MS = 300;

const inAddress = (param: string) => new URLSearchParams(window.location.search).get(param) ?? '';

/**
 * The text of a search box, kept in the address. It is written a moment after the typing stops
 * (Safari refuses more than 100 history changes in 30 seconds); `settled` is what is written.
 */
export function useSearchText(param: string) {
  const settled = useSearchParams().get(param) ?? '';
  const [text, setText] = useState(settled);
  const written = useRef(settled);

  const follow = useCallback(() => {
    const now = inAddress(param);
    if (now === written.current) return;
    written.current = now;
    setText(now);
  }, [param]);
  // The page's own writes also arrive here, late: only what someone else wrote (a link) counts.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs whenever the address changes
  useEffect(follow, [follow, settled]);
  // Back can undo a change before `settled` has shown it.
  useEffect(() => {
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, [follow]);

  const write = useCallback(
    (value: string) => {
      const next = value.trim();
      written.current = next;
      if (next === inAddress(param)) return;
      const q = new URLSearchParams(window.location.search);
      if (next) q.set(param, next);
      else q.delete(param);
      const search = q.toString();
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`,
      );
    },
    [param],
  );
  useEffect(() => {
    const id = setTimeout(() => write(text), SETTLE_MS);
    return () => clearTimeout(id);
  }, [text, write]);

  return { text, setText, settled, write };
}
