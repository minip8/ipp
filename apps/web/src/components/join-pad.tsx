'use client';
import { GUEST_NAME_MAX, type InviteInfo } from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { cleanGuestName } from '@/features/room/logic';
import { ApiRequestError, api } from '@/lib/api';
import { hasNothingToShow, qk, useMe } from '@/lib/queries';
import type { Me } from '@/lib/schemas';
import { tabHref } from '@/lib/track';
import { useTrack } from '@/lib/track-hooks';
import { AuthGate } from './auth-gate';
import { Logo } from './logo';
import { ErrorState, InlineError, useRetryCountdown } from './states';
import { Button } from './ui/button';
import { Input, Label } from './ui/input';
import { Spinner } from './ui/spinner';

function Joining({ token }: { token: string }) {
  const router = useRouter();
  const interviews = tabHref(useTrack(), 'interviews');
  const join = useMutation({
    mutationFn: () => api.joinPad(token),
    onSuccess: ({ padId }) => router.replace(`/pads/${padId}`),
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: join once on mount
  useEffect(() => {
    join.mutate();
  }, []);
  if (join.isError)
    return (
      <div className="text-center">
        <ErrorState
          error={join.error}
          title="This invite link does not work"
          onRetry={() => join.mutate()}
        />
        <Button asChild variant="ghost">
          <Link href={interviews}>Go to your interviews</Link>
        </Button>
      </div>
    );
  return (
    <p className="flex items-center gap-2 text-sm text-fg-muted" role="status">
      <Spinner /> Joining the interview…
    </p>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="w-full max-w-sm px-4">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

function AlreadyIn({
  invite,
  member,
}: {
  invite: InviteInfo;
  member: NonNullable<InviteInfo['member']>;
}) {
  const host = member.role === 'owner';
  const pad = `/pads/${member.padId}`;
  if (invite.status === 'ended')
    return (
      <Shell title="This interview has ended">
        <p className="mt-2 text-sm text-fg-muted">
          {host
            ? 'The link no longer lets anyone new in. Those who took part can still open their pad with it.'
            : 'Your pad is still here to read.'}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          {host && (
            <Button asChild variant="primary" size="lg">
              <Link href={`${pad}/report`}>See the report</Link>
            </Button>
          )}
          <Button asChild variant={host ? 'secondary' : 'primary'} size="lg">
            <Link href={pad}>{host ? 'Open the pad' : 'Open your pad'}</Link>
          </Button>
        </div>
      </Shell>
    );
  return (
    <Shell title={host ? 'This is your room' : 'You are already in this interview'}>
      <p className="mt-2 text-sm text-fg-muted">
        {host
          ? 'Send this link to your candidate. They type their name and are in.'
          : `${invite.hostName} is the interviewer. Everything you wrote is still there.`}
      </p>
      <Button asChild variant="primary" size="lg" className="mt-6 w-full">
        <Link href={pad}>
          {host ? 'Open the room' : 'Rejoin'} <ArrowRightIcon />
        </Link>
      </Button>
    </Shell>
  );
}

function JoinRoom({ token, invite, me }: { token: string; invite: InviteInfo; me: Me | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const nameId = useId();
  const account = me && !me.guest ? me : null;
  const [name, setName] = useState(me?.guest ? me.name : '');
  const join = useMutation({
    mutationFn: () => (account ? api.joinPad(token) : api.joinAsGuest(token, cleanGuestName(name))),
    onSuccess: async ({ padId }) => {
      // The session may be new (a guest was just created): everything keyed on "me" is stale.
      await qc.invalidateQueries({ queryKey: qk.me });
      router.replace(`/pads/${padId}`);
    },
  });
  const wait = useRetryCountdown(join.error);
  const refusal = join.error instanceof ApiRequestError ? join.error.code : null;

  // Joining makes them a member too: the pad is about to open then.
  if (invite.member && (join.isIdle || join.isError))
    return <AlreadyIn invite={invite} member={invite.member} />;
  if (invite.status === 'ended' || refusal === 'pad_ended')
    return (
      <Shell title="This interview has ended">
        <p className="mt-2 text-sm text-fg-muted">
          {invite.hostName} has closed the room, so the link no longer lets anyone in.
        </p>
      </Shell>
    );
  if (refusal === 'pad_full')
    return (
      <Shell title="This interview is full">
        <p className="mt-2 text-sm text-fg-muted">
          Ask {invite.hostName} to make room for you, then try again.
        </p>
        <Button
          className="mt-6 w-full"
          size="lg"
          disabled={join.isPending}
          onClick={() => join.mutate()}
        >
          {join.isPending && <Spinner />} Try again
        </Button>
      </Shell>
    );
  const valid = Boolean(account) || cleanGuestName(name).length > 0;
  return (
    <Shell
      title={
        invite.observer
          ? `${invite.hostName} invited you to watch an interview`
          : `${invite.hostName} invited you to an interview`
      }
    >
      <p className="mt-2 text-sm text-fg-muted">
        {invite.observer ? (
          <>
            You&apos;ll join as an observer: you see everything as it happens and can chat, but not
            type or run code. The others see that you are there.
          </>
        ) : invite.format === 'quant' ? (
          <>
            You&apos;ll share a scratchpad, a whiteboard and a chat with {invite.hostName}. They see
            what you write as you go, and the report notes when you leave the tab.
          </>
        ) : (
          <>
            You&apos;ll share a code editor and a chat with {invite.hostName}. They see your code as
            you type, and the report notes when you paste or leave the tab.
          </>
        )}
      </p>
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !join.isPending && wait === 0) join.mutate();
        }}
      >
        {account ? (
          <p className="rounded-md border border-border bg-surface-2 px-3 py-2 text-sm">
            You&apos;ll join as <span className="font-medium">{account.name}</span>.
          </p>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor={nameId}>Your name</Label>
            <Input
              id={nameId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={GUEST_NAME_MAX}
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="go"
              autoFocus
              placeholder={
                invite.observer
                  ? 'As the others should see it'
                  : 'As your interviewer should see it'
              }
            />
          </div>
        )}
        <InlineError error={join.error} />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!valid || join.isPending || wait > 0}
        >
          {join.isPending ? <Spinner /> : null}
          {wait > 0
            ? `Try again in ${wait}s`
            : invite.observer
              ? 'Join as an observer'
              : 'Join the interview'}
          {!join.isPending && wait === 0 && <ArrowRightIcon />}
        </Button>
        {!account && (
          <p className="text-center text-xs text-fg-muted">
            No account needed.{' '}
            <Link
              href={`/sign-in?next=${encodeURIComponent(`/join/${token}`)}`}
              className="font-medium text-accent-text hover:underline"
            >
              Sign in instead
            </Link>
          </p>
        )}
      </form>
    </Shell>
  );
}

function Invite({ token }: { token: string }) {
  const me = useMe();
  const invite = useQuery({
    // The answer depends on who asks: a member is told so.
    queryKey: [...qk.invite(token), me.data?.id ?? null],
    queryFn: () => api.invite(token),
    enabled: !me.isPending,
    placeholderData: (last, query) => (query?.queryKey[1] === token ? last : undefined),
    retry: false,
  });
  if (invite.isPending || me.isPending)
    return (
      <p className="flex items-center gap-2 text-sm text-fg-muted" role="status">
        <Spinner /> Opening the invite…
      </p>
    );
  if (hasNothingToShow(invite))
    return invite.error instanceof ApiRequestError && invite.error.isNotFound ? (
      <Shell title="This invite link does not work">
        <p className="mt-2 text-sm text-fg-muted">
          The interview it led to was deleted, or the link is incomplete. Ask whoever invited you
          for a new one.
        </p>
      </Shell>
    ) : (
      <ErrorState error={invite.error} onRetry={() => invite.refetch()} />
    );
  if (invite.data.kind === 'room')
    return <JoinRoom token={token} invite={invite.data} me={me.data ?? null} />;
  return (
    <AuthGate fallback={<Spinner />}>
      <Joining token={token} />
    </AuthGate>
  );
}

export function JoinPad({ token }: { token: string }) {
  return (
    <div className="flex min-h-dvh flex-col" data-app-shell>
      <header className="flex h-14 shrink-0 items-center px-4">
        <Logo />
      </header>
      <main className="flex flex-1 items-start justify-center pt-[6vh] pb-16 sm:pt-[15vh] sm:pb-0">
        <Invite token={token} />
      </main>
    </div>
  );
}
