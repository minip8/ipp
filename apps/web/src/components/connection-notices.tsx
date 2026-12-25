'use client';
import { onlineManager } from '@tanstack/react-query';
import { LogInIcon, WifiOffIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { useKnownMe } from '@/lib/queries';
import { useSessionEnded } from '@/lib/session';
import { Button } from './ui/button';

export function OfflineBar() {
  const online = useSyncExternalStore(
    (l) => onlineManager.subscribe(l),
    () => onlineManager.isOnline(),
    () => true,
  );
  if (online) return null;
  return (
    <p
      role="status"
      className="flex items-center justify-center gap-2 bg-warn-soft px-4 py-1.5 text-center text-xs font-medium text-warn-text"
    >
      <WifiOffIcon className="size-3.5 shrink-0" aria-hidden />
      You are offline. Nothing is saved until the connection is back.
    </p>
  );
}

export function SessionNotice() {
  const ended = useSessionEnded();
  const me = useKnownMe();
  const path = usePathname();
  if (!ended || !me || path.startsWith('/sign-')) return null;
  const guest = me.guest;
  return (
    <div
      role="alert"
      data-testid="signed-out"
      className="fixed inset-x-4 top-16 z-[60] mx-auto flex w-fit max-w-xl flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-surface px-4 py-3 text-sm shadow-overlay"
    >
      <span className="min-w-0 flex-1">
        <span className="font-medium">You have been signed out.</span>{' '}
        {guest
          ? 'Nothing you do here is saved. Copy what you need, then open your invite link again.'
          : 'Sign in again in the new tab, then come back: this page stays as it is.'}
      </span>
      {!guest && (
        <Button asChild size="sm" variant="primary">
          <a href="/sign-in" target="_blank" rel="noopener">
            <LogInIcon /> Sign in
          </a>
        </Button>
      )}
    </div>
  );
}
