'use client';
import { cleanName, PASSWORD_MIN } from '@ipp/contracts';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ApiRequestError, retryLabel } from '@/lib/api';
import {
  auth,
  authErrorField,
  isExistingAccount,
  safeNext,
  socialErrorMessage,
  typedEmail,
  withNext,
} from '@/lib/auth';
import { useHydrated } from '@/lib/hydration';
import { hasNothingToShow, qk, useConfig, useMe } from '@/lib/queries';
import { AuthShell } from './auth-shell';
import { InlineError, useRetryCountdown } from './states';
import { Button } from './ui/button';
import { FieldHint, Input, Label } from './ui/input';
import { Skeleton } from './ui/skeleton';

function GitHubIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden className="size-4">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  );
}

const LINK = 'font-medium text-accent-text hover:underline';

type Provider = 'google' | 'github';
const PROVIDERS: { id: Provider; label: string; icon: () => ReactNode }[] = [
  { id: 'google', label: 'Google', icon: GoogleIcon },
  { id: 'github', label: 'GitHub', icon: GitHubIcon },
];

const ERROR_ID = 'auth-error';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter();
  const search = useSearchParams();
  const rawNext = search.get('next');
  const next = safeNext(rawNext);
  const qc = useQueryClient();
  // Until then the browser itself would send the form, by default with the password in the address.
  const hydrated = useHydrated();
  const config = useConfig();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(typedEmail.get);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<Provider | null>(null);
  const socialError = socialErrorMessage(search.get('error'));
  const [error, setError] = useState<unknown>(socialError ? new Error(socialError) : null);
  const wait = useRetryCountdown(error);
  const isSignUp = mode === 'sign-up';
  const social = PROVIDERS.filter((p) =>
    p.id === 'google' ? config.data?.googleAuth : config.data?.githubAuth,
  );
  const noConfig = hasNothingToShow(config);
  const me = useMe();
  const signedIn = Boolean(me.data && !me.data.guest);
  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);

  // What was typed, or filled in by a password manager, before React took over the server's HTML:
  // it is in the fields but not in the state, and the next render would empty them.
  const form = useRef<HTMLFormElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const typed = (field: string) => {
      const input = form.current?.elements.namedItem(field);
      return input instanceof HTMLInputElement ? input.value : '';
    };
    setName((v) => v || typed('name'));
    setEmail((v) => v || typed('email'));
    setPassword((v) => v || typed('password'));
  }, []);

  // Back from the provider's page, the browser may show this one as it was left.
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) setLeaving(null);
    };
    window.addEventListener('pageshow', shown);
    return () => window.removeEventListener('pageshow', shown);
  }, []);

  async function onSocial(provider: Provider) {
    setLeaving(provider);
    setError(null);
    try {
      await auth.social(provider, next, withNext(isSignUp ? '/sign-up' : '/sign-in', rawNext));
    } catch (err) {
      setError(err);
      setLeaving(null);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSignUp && !cleanName(name)) {
      setError(new ApiRequestError(400, 'INVALID_NAME', 'Enter your name.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (isSignUp) await auth.signUp(cleanName(name), email.trim(), password);
      else await auth.signIn(email.trim(), password);
      typedEmail.set('');
      qc.removeQueries({ queryKey: qk.me });
      await qc.invalidateQueries();
      router.replace(next);
    } catch (err) {
      setError(err);
      setBusy(false);
      if (err instanceof ApiRequestError && err.isUnauthorized) passwordRef.current?.focus();
    }
  }

  const wrong = authErrorField(error);
  const exists = isExistingAccount(error);
  const refused = !isSignUp && error instanceof ApiRequestError && error.status === 401;
  const keepEmail = () => typedEmail.set(email.trim());

  if (signedIn) return <div className="min-h-dvh bg-bg" data-app-shell />;

  return (
    <AuthShell title={isSignUp ? 'Create your account' : 'Welcome back'}>
      {(config.isPending || noConfig || social.length > 0) && (
        <>
          <div className="mt-6 space-y-2.5">
            {config.isPending ? (
              // As tall as the two buttons, so that the form below does not move when they come.
              <div className="space-y-2.5" role="status" aria-busy="true" aria-label="Loading">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : noConfig ? (
              <p role="alert" className="text-sm text-fg-muted">
                Could not check whether you can sign in with Google or GitHub.{' '}
                <button type="button" className={LINK} onClick={() => config.refetch()}>
                  Try again
                </button>
              </p>
            ) : (
              social.map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  size="lg"
                  className="w-full"
                  pending={leaving === id}
                  aria-disabled={busy || leaving !== null}
                  onClick={() => onSocial(id)}
                >
                  <Icon /> Continue with {label}
                </Button>
              ))
            )}
          </div>
          <div className="my-5 flex items-center gap-3 text-2xs font-medium tracking-wider text-fg-subtle uppercase">
            <span className="h-px flex-1 bg-border" /> or with email{' '}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form
        ref={form}
        method="post"
        onSubmit={onSubmit}
        className={config.isSuccess && social.length === 0 ? 'mt-6 space-y-4' : 'space-y-4'}
        noValidate={false}
      >
        {isSignUp && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="next"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              aria-invalid={wrong === 'name' || undefined}
              aria-describedby={wrong === 'name' ? ERROR_ID : undefined}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete={isSignUp ? 'email' : 'username'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={wrong === 'email' || undefined}
            aria-describedby={wrong === 'email' ? ERROR_ID : undefined}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor="password">Password</Label>
            {!isSignUp && config.data?.passwordReset && (
              <Link
                href={withNext('/forgot-password', rawNext)}
                onClick={keepEmail}
                className={`text-xs ${LINK}`}
              >
                Forgot password?
              </Link>
            )}
          </div>
          <Input
            id="password"
            ref={passwordRef}
            name="password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint={isSignUp ? 'done' : 'go'}
            required
            minLength={isSignUp ? PASSWORD_MIN : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={wrong === 'password' || undefined}
            aria-describedby={
              wrong === 'password' ? ERROR_ID : isSignUp ? 'password-hint' : undefined
            }
          />
          {isSignUp && (
            <FieldHint id="password-hint">At least {PASSWORD_MIN} characters.</FieldHint>
          )}
        </div>
        <InlineError
          id={ERROR_ID}
          error={
            exists
              ? new Error('You already have an account with this email.')
              : refused
                ? new Error('Invalid email or password.')
                : error
          }
        >
          {exists ? (
            <Link
              href={withNext('/sign-in', rawNext)}
              onClick={keepEmail}
              className="font-medium underline underline-offset-2"
            >
              Sign in
            </Link>
          ) : refused && social.length > 0 ? (
            // Always the same, so that it does not tell whether there is such an account.
            `If you signed up with ${social.map((p) => p.label).join(' or ')}, use that button above.`
          ) : null}
        </InlineError>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full disabled:opacity-100"
          disabled={!hydrated}
          pending={busy}
          aria-disabled={leaving !== null || wait > 0}
        >
          {wait > 0 ? retryLabel(wait) : isSignUp ? 'Create account' : 'Sign in'}
        </Button>
      </form>

      {!isSignUp && next.startsWith('/pads/') && !me.data?.guest && (
        <p className="mt-6 text-sm text-fg-muted">
          Joined with an invite link? Open that link again instead: you do not need an account.
        </p>
      )}

      {isSignUp && (
        <p className="mt-6 text-sm text-fg-muted">
          <Link className={LINK} href="/privacy">
            What we store and how to delete it
          </Link>
        </p>
      )}

      <p className="mt-6 text-sm text-fg-muted">
        {isSignUp ? 'Already have an account? ' : 'New here? '}
        <Link
          className={LINK}
          href={withNext(isSignUp ? '/sign-in' : '/sign-up', rawNext)}
          onClick={keepEmail}
        >
          {isSignUp ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </AuthShell>
  );
}
