'use client';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { sendRequest } from '@/lib/api';
import { earlyRequests, rememberedSession, sendEarly } from '@/lib/early';
import { useHydrated } from '@/lib/hydration';
import { hasNothingToShow, qk, useMe } from '@/lib/queries';
import { ErrorState } from './states';

/** Only the first page of a document is opened before the session is known. */
let opened = false;

function useEarlyData() {
  const qc = useQueryClient();
  const pathname = usePathname();
  const search = useSearchParams();
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, for the page first opened
  useEffect(() => {
    if (opened) return;
    opened = true;
    if (qc.getQueryData(qk.me) === undefined)
      sendEarly(earlyRequests(pathname, search, rememberedSession()), sendRequest);
  }, []);
}

export function AuthGate({
  children,
  fallback,
  allowGuest = false,
}: {
  children: ReactNode;
  fallback: ReactNode;
  allowGuest?: boolean;
}) {
  const me = useMe();
  useEarlyData();
  const hydrated = useHydrated();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const refused = me.data === null || (me.data?.guest === true && !allowGuest);
  useEffect(() => {
    // A cached "signed out" answer may be stale right after signing in; wait for the refetch.
    if (refused && !me.isFetching) {
      const here = pathname + (search.size ? `?${search.toString()}` : '');
      router.replace(`/sign-in?next=${encodeURIComponent(here)}`);
    }
  }, [refused, me.isFetching, pathname, search, router]);
  if (hasNothingToShow(me))
    return <ErrorState error={me.error} onRetry={() => me.refetch()} className="min-h-[60vh]" />;
  // The server sent the fallback: the session it did not have must not change the first render.
  if (!hydrated || !me.data || refused) return <>{fallback}</>;
  return <>{children}</>;
}
