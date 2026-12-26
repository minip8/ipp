'use client';
import {
  ACCOUNT_NAME_MAX,
  type AccountInfo,
  cleanName,
  PASSWORD_MIN,
  type SignInMethod,
} from '@ipp/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, InlineError, useRetryCountdown } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldHint, Input, Label } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiRequestError, api } from '@/lib/api';
import { auth, authErrorField } from '@/lib/auth';
import { hasNothingToShow, qk, useConfig, useMe } from '@/lib/queries';
import type { Me } from '@/lib/schemas';
import { DeleteAccount } from './delete-account';

const LINK = 'font-medium text-accent-text underline-offset-2 hover:underline';

const METHOD: Record<SignInMethod, string> = {
  password: 'your email and password',
  google: 'Google',
  github: 'GitHub',
};

function Profile({ me, methods }: { me: Me; methods: SignInMethod[] }) {
  const qc = useQueryClient();
  const [name, setName] = useState(me.name);
  const save = useMutation({
    mutationFn: () => api.setName(cleanName(name)),
    onSuccess: (saved) => {
      setName(saved.name);
      qc.setQueryData<Me | null>(qk.me, (x) => (x ? { ...x, name: saved.name } : x));
      toast.success('Name saved');
    },
  });
  const wait = useRetryCountdown(save.error);
  const next = cleanName(name);
  return (
    <Card aria-labelledby="profile-heading">
      <CardHeader>
        <CardTitle id="profile-heading">Profile</CardTitle>
      </CardHeader>
      <form
        className="space-y-4 p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (next && next !== me.name) save.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="account-name">Name</Label>
          <div className="flex gap-2">
            <Input
              id="account-name"
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="done"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={ACCOUNT_NAME_MAX}
              aria-describedby="account-name-hint"
            />
            <Button
              type="submit"
              className="h-9"
              pending={save.isPending}
              aria-disabled={wait > 0 || next === me.name}
              disabled={!next}
            >
              Save
            </Button>
          </div>
          <FieldHint id="account-name-hint">
            The people you interview with see it in the room.
          </FieldHint>
        </div>
        <InlineError error={save.error} />
        <div className="text-sm">
          <p className="font-medium">Email</p>
          <p className="mt-0.5 break-words">{me.email}</p>
          {methods.length > 0 && (
            <p className="mt-0.5 text-fg-muted">
              You sign in with {methods.map((m) => METHOD[m]).join(' or ')}.
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}

function Password({ email }: { email: string }) {
  const config = useConfig();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const change = useMutation({
    mutationFn: () => auth.changePassword(current, next),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      toast.success('Password changed', { description: 'Your other devices were signed out.' });
    },
  });
  const wait = useRetryCountdown(change.error);
  const wrong = change.error instanceof ApiRequestError && change.error.code === 'INVALID_PASSWORD';
  return (
    <Card aria-labelledby="password-heading">
      <CardHeader>
        <CardTitle id="password-heading">Password</CardTitle>
      </CardHeader>
      <form
        className="space-y-4 p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate();
        }}
      >
        {/* Tells a password manager which account the new password belongs to. */}
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor="current-password">Current password</Label>
            {config.data?.passwordReset && (
              <Link href="/forgot-password" className={`text-xs ${LINK}`}>
                Forgot password?
              </Link>
            )}
          </div>
          <Input
            id="current-password"
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            aria-invalid={wrong || undefined}
            aria-describedby={wrong ? 'password-error' : undefined}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            aria-invalid={(!wrong && authErrorField(change.error) === 'password') || undefined}
            aria-describedby="new-password-hint"
          />
          <FieldHint id="new-password-hint">
            At least {PASSWORD_MIN} characters. Changing it signs out your other devices.
          </FieldHint>
        </div>
        <InlineError
          id="password-error"
          error={wrong ? new Error('That is not your current password.') : change.error}
        />
        <Button type="submit" pending={change.isPending} aria-disabled={wait > 0}>
          Change password
        </Button>
      </form>
    </Card>
  );
}

function Devices() {
  const others = useMutation({
    mutationFn: auth.signOutOthers,
    onSuccess: () => toast.success('Your other devices were signed out'),
  });
  const wait = useRetryCountdown(others.error);
  return (
    <Card aria-labelledby="devices-heading">
      <CardHeader>
        <CardTitle id="devices-heading">Devices</CardTitle>
      </CardHeader>
      <div className="space-y-4 p-4 sm:p-5">
        <p className="text-sm text-fg-muted">
          Signs you out everywhere but here. Editors stay connected until you disconnect them under{' '}
          <Link href="/settings/editors" className={LINK}>
            Editors
          </Link>
          .
        </p>
        <InlineError error={others.error} />
        <Button pending={others.isPending} aria-disabled={wait > 0} onClick={() => others.mutate()}>
          Sign out other devices
        </Button>
      </div>
    </Card>
  );
}

function Sections({ me, info }: { me: Me; info: AccountInfo }) {
  const hasPassword = info.methods.includes('password');
  return (
    <>
      <Profile me={me} methods={info.methods} />
      {hasPassword && <Password email={me.email} />}
      <Devices />
      <DeleteAccount hasPassword={hasPassword} />
    </>
  );
}

export function AccountSettings() {
  const me = useMe();
  const info = useQuery({ queryKey: qk.account, queryFn: api.account });
  return (
    <div className="space-y-6">
      <h2 className="sr-only">Account</h2>
      {hasNothingToShow(info) ? (
        <ErrorState error={info.error} onRetry={() => info.refetch()} />
      ) : !me.data || !info.data ? (
        <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading">
          <Skeleton className="h-52" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <Sections me={me.data} info={info.data} />
      )}
    </div>
  );
}
