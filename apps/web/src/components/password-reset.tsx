'use client';
import { PASSWORD_MIN } from '@ipp/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApiRequestError } from '@/lib/api';
import { auth, authErrorField, typedEmail, withNext } from '@/lib/auth';
import { useHydrated } from '@/lib/hydration';
import { hasNothingToShow, useConfig } from '@/lib/queries';
import { AuthShell } from './auth-shell';
import { ErrorState, InlineError, useRetryCountdown } from './states';
import { Button } from './ui/button';
import { FieldHint, Input, Label } from './ui/input';

const LINK = 'font-medium text-accent-text hover:underline';
const TEXT = 'mt-2 text-sm text-fg-muted';

export function ForgotPassword() {
  const hydrated = useHydrated();
  const signIn = withNext('/sign-in', useSearchParams().get('next'));
  const config = useConfig();
  const [email, setEmail] = useState(typedEmail.get);
  const ask = useMutation({ mutationFn: () => auth.requestPasswordReset(email.trim()) });
  const wait = useRetryCountdown(ask.error);
  const back = (
    <p className="mt-6 text-sm text-fg-muted">
      <Link href={signIn} onClick={() => typedEmail.set(email.trim())} className={LINK}>
        Back to sign in
      </Link>
    </p>
  );

  if (hasNothingToShow(config))
    return (
      <AuthShell title="Forgot your password?">
        <ErrorState error={config.error} onRetry={() => config.refetch()} />
      </AuthShell>
    );
  if (config.data && !config.data.passwordReset)
    return (
      <AuthShell title="Forgot your password?">
        <p className={TEXT}>This site cannot send email yet, so a password cannot be reset.</p>
        {back}
      </AuthShell>
    );
  if (ask.isSuccess)
    return (
      <AuthShell title="Check your email">
        <p className={TEXT} role="status">
          If that address has an account, we sent a link to it. The link works for an hour. If
          nothing arrives, look in your spam folder.
        </p>
        {back}
      </AuthShell>
    );
  return (
    <AuthShell title="Forgot your password?">
      <p className={TEXT}>Enter your email and we will send you a link to choose a new one.</p>
      <form
        method="post"
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          ask.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <InlineError error={ask.error} />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full disabled:opacity-100"
          disabled={!hydrated}
          pending={ask.isPending}
          aria-disabled={config.isPending || wait > 0}
        >
          Send the link
        </Button>
      </form>
      {back}
    </AuthShell>
  );
}

export function ResetPassword() {
  const hydrated = useHydrated();
  const token = useSearchParams().get('token') ?? '';
  const qc = useQueryClient();
  const [password, setPassword] = useState('');
  const reset = useMutation({
    mutationFn: () => auth.resetPassword(token, password),
    // The session of this browser has ended too.
    onSuccess: () => qc.clear(),
  });
  const wait = useRetryCountdown(reset.error);
  const spent =
    token === '' ||
    (reset.error instanceof ApiRequestError &&
      ['INVALID_TOKEN', 'USER_NOT_FOUND'].includes(reset.error.code));

  if (reset.isSuccess)
    return (
      <AuthShell title="Your password is changed">
        <p className={TEXT} role="status">
          Every device has been signed out and connected editors were disconnected.
        </p>
        <Button asChild variant="primary" size="lg" className="mt-6 w-full">
          <Link href="/sign-in">Sign in</Link>
        </Button>
      </AuthShell>
    );
  if (spent)
    return (
      <AuthShell title="This link no longer works">
        <p className={TEXT}>
          A link works once, for an hour.{' '}
          <Link href="/forgot-password" className={LINK}>
            Ask for a new one
          </Link>
        </p>
      </AuthShell>
    );
  return (
    <AuthShell title="Choose a new password">
      <form
        method="post"
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          reset.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            enterKeyHint="done"
            required
            minLength={PASSWORD_MIN}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={authErrorField(reset.error) === 'password' || undefined}
            aria-describedby={
              authErrorField(reset.error) === 'password'
                ? 'password-hint reset-error'
                : 'password-hint'
            }
          />
          <FieldHint id="password-hint">
            At least {PASSWORD_MIN} characters. Your other devices will be signed out.
          </FieldHint>
        </div>
        <InlineError id="reset-error" error={reset.error} />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full disabled:opacity-100"
          disabled={!hydrated}
          pending={reset.isPending}
          aria-disabled={wait > 0}
        >
          Change password
        </Button>
      </form>
    </AuthShell>
  );
}
