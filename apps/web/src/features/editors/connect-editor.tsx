'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckIcon, CodeXmlIcon } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { EmptyState, ErrorState, InlineError } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiRequestError, api } from '@/lib/api';
import { withNext } from '@/lib/auth';
import { hasNothingToShow, qk, useMe } from '@/lib/queries';
import { useSignOut } from '@/lib/use-sign-out';

const isGone = (e: unknown) => e instanceof ApiRequestError && e.isNotFound;

export function ConnectEditor({ code }: { code: string }) {
  const me = useMe();
  const qc = useQueryClient();
  const info = useQuery({
    queryKey: qk.editorConnect(code),
    queryFn: () => api.editorConnect(code),
    enabled: code !== '',
    retry: false,
    // Once answered the code is gone, and a refetch would replace the outcome with an error.
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });
  const decide = useMutation({
    mutationFn: (approve: boolean) => api.decideEditorConnect(code, approve),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.editors }),
  });
  const signOut = useSignOut();
  const switching = useMutation({
    mutationFn: () => signOut(withNext('/sign-in', `/connect?code=${encodeURIComponent(code)}`)),
  });

  let body: ReactNode;
  if (code === '' || isGone(info.error) || isGone(decide.error))
    body = (
      <EmptyState icon={CodeXmlIcon} title="This link no longer works">
        It has expired or was already used. In your editor, run “interview++: Sign in to the
        website” again.
      </EmptyState>
    );
  else if (hasNothingToShow(info))
    body = <ErrorState error={info.error} onRetry={() => info.refetch()} />;
  else if (decide.isSuccess)
    body = decide.variables ? (
      <EmptyState
        icon={CheckIcon}
        title="Your editor is connected"
        action={
          <Button asChild size="sm">
            <Link href="/settings/editors">Manage editors</Link>
          </Button>
        }
      >
        Go back to your editor. You can close this page.
      </EmptyState>
    ) : (
      <EmptyState icon={CodeXmlIcon} title="Not connected">
        The editor was refused and got nothing from your account.
      </EmptyState>
    );
  else if (info.isPending)
    body = (
      <div className="p-6" role="status" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-24 w-full" />
      </div>
    );
  else
    body = (
      <div className="space-y-5 p-5 sm:p-6">
        <p className="text-sm">
          <span className="font-medium">{info.data.label}</span> wants to connect to your account
          {me.data ? ` (${me.data.email})` : ''}. Check that it shows this code:
        </p>
        <p
          className="rounded-md border border-border bg-surface-2 py-4 text-center font-mono text-2xl font-semibold tracking-widest"
          data-testid="connect-code"
        >
          {info.data.userCode}
        </p>
        <p className="text-sm text-fg-muted">
          It will be able to download problems with their hidden tests, see which problems you have
          solved, read the code of your attempts at them, and save the code you run. It cannot open
          your interviews, your AI key or your settings.
        </p>
        <p className="text-sm text-fg-muted">
          If you did not start this in your own editor just now, choose Refuse.
        </p>
        <InlineError error={decide.error ?? switching.error} />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            pending={decide.isPending && decide.variables}
            aria-disabled={decide.isPending}
            onClick={() => decide.mutate(true)}
          >
            The code matches, connect
          </Button>
          <Button
            variant="ghost"
            aria-disabled={decide.isPending}
            onClick={() => decide.mutate(false)}
          >
            Refuse
          </Button>
        </div>
        <p className="text-xs text-fg-muted">
          Not you?{' '}
          <button
            type="button"
            className="font-medium text-accent-text underline-offset-2 hover:underline"
            disabled={decide.isPending || switching.isPending}
            onClick={() => switching.mutate()}
          >
            Use another account
          </button>
          . This signs you out here, which also removes a saved AI key.
        </p>
      </div>
    );
  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:px-6">
      <h1 className="text-xl font-semibold tracking-tight">Connect your editor</h1>
      <Card className="mt-6">{body}</Card>
    </div>
  );
}
