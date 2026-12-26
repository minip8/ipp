'use client';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AuthGate } from '@/components/auth-gate';
import { Logo } from '@/components/logo';
import { ErrorState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { ApiRequestError, api } from '@/lib/api';
import { hasNothingToShow, qk, useMe } from '@/lib/queries';
import { tabHref } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';
import { PadSkeleton } from './pad-skeleton';
import { usePadTitle } from './pad-title';
import { PadSessionProvider } from './session';
import { Workspace } from './workspace';

/**
 * A quant pad's workspace, in a chunk of its own: it typesets math, so KaTeX (script, stylesheet
 * and fonts) loads with it and never with a coding pad. It mounts no editor, so Monaco never
 * loads in a quant pad.
 */
const QuantWorkspace = dynamic(
  () => import('@/features/quant-pad/quant-workspace').then((m) => m.QuantWorkspace),
  { ssr: false, loading: () => <PadSkeleton /> },
);

function PadTitle() {
  usePadTitle();
  return null;
}

function PadLoader({ id }: { id: string }) {
  const me = useMe();
  const interviews = tabHref(useTrack(), 'interviews');
  const q = useQuery({
    queryKey: qk.pad(id),
    queryFn: () => api.pad(id),
    staleTime: Number.POSITIVE_INFINITY,
    // The session starts from this answer once and then follows events, which never reach the
    // cache: a copy from an earlier visit is out of date.
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  if (!q.isFetchedAfterMount || q.isPending || !me.data) return <PadSkeleton />;
  if (hasNothingToShow(q)) {
    const notFound =
      q.error instanceof ApiRequestError && (q.error.status === 404 || q.error.status === 403);
    return (
      <div className="flex min-h-dvh flex-col">
        <header className="flex h-14 items-center px-4">
          <Logo href={me.data.guest ? '/' : interviews} />
        </header>
        <div className="flex flex-1 items-start justify-center pt-[12vh]">
          {notFound ? (
            <div className="max-w-sm text-center">
              <h1 className="text-lg font-semibold">This pad is not available</h1>
              <p className="mt-1 text-sm text-fg-muted">
                It was deleted, it does not exist, or you are not a member. If someone invited you,
                open their invite link again, or ask them for a new one.
              </p>
              {!me.data.guest && (
                <Button asChild className="mt-5" variant="primary">
                  <Link href={interviews}>Go to your interviews</Link>
                </Button>
              )}
            </div>
          ) : (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          )}
        </div>
      </div>
    );
  }
  return (
    <PadSessionProvider key={id} detail={q.data} me={me.data}>
      <PadTitle />
      {q.data.pad.format === 'quant' ? <QuantWorkspace /> : <Workspace />}
    </PadSessionProvider>
  );
}

export function PadPage({ id }: { id: string }) {
  return (
    <AuthGate fallback={<PadSkeleton />} allowGuest>
      <PadLoader id={id} />
    </AuthGate>
  );
}
