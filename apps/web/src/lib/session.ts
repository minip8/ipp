import { useSyncExternalStore } from 'react';

/**
 * Whether the server has stopped recognising a session this tab was using. The page stays up, so
 * that nothing on it is lost: the user signs in again in another tab and carries on here.
 */
let ended = false;
const listeners = new Set<() => void>();

function set(value: boolean) {
  if (ended === value) return;
  ended = value;
  for (const l of listeners) l();
}

export const sessionEnded = () => set(true);
export const sessionRestored = () => set(false);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useSessionEnded = () =>
  useSyncExternalStore(
    subscribe,
    () => ended,
    () => false,
  );
