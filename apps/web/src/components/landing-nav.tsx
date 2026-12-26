'use client';
import { ArrowRightIcon } from 'lucide-react';
import Link from 'next/link';
import { useMe } from '@/lib/queries';
import { tabHref } from '@/lib/track';
import { cn } from '@/lib/utils';
import { AppHeader } from './app-header';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';
import { Button } from './ui/button';

/**
 * The home page is the same URL signed in or out; only its links differ. A guest (in a room by
 * its link, no account) is shown the signed-out links, since the app pages would refuse them.
 */
function useAccount() {
  const me = useMe();
  return { loading: me.isPending, account: me.data && !me.data.guest ? me.data : null };
}

/** `returning`: the request had a session cookie, so the signed-in page is the likelier one. */
type Returning = { returning?: boolean };

/** Signed in, the home page carries the app's own header, so the links do not move about. */
export function LandingHeader({ returning }: Returning) {
  const { loading, account } = useAccount();
  if (account || (loading && returning)) return <AppHeader />;
  return (
    <header className="mx-auto flex h-14 max-w-6xl items-center px-4 short-run:hidden sm:px-6">
      <Logo />
      <nav className="ml-auto flex items-center gap-1.5" aria-label="Account">
        <ThemeToggle />
        {!loading && (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/sign-up">Get started</Link>
            </Button>
          </>
        )}
      </nav>
    </header>
  );
}

export function LandingActions({ returning }: Returning) {
  const { loading, account } = useAccount();
  // Kept in place but hidden: no button changes under a pointer that is about to press it.
  const unknown = loading && returning;
  return (
    <>
      <div className={cn('mt-7 flex flex-wrap items-center gap-3', unknown && 'invisible')}>
        {account ? (
          <>
            <Button asChild variant="primary" size="lg">
              <Link href={tabHref('software', 'interviews')}>
                Start a coding interview <ArrowRightIcon />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href={tabHref('quant', 'practice')}>
                Quant questions <ArrowRightIcon />
              </Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild variant="primary" size="lg">
              <Link href="/sign-up">
                Create an account <ArrowRightIcon />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/try">Try a one-minute test</Link>
            </Button>
          </>
        )}
        {!loading && !account && (
          <Button asChild variant="ghost" size="lg">
            <Link href="/sign-in">I have an account</Link>
          </Button>
        )}
      </div>
      {!account && !unknown && (
        <p className="mt-3 text-sm text-fg-muted">
          Free. The AI interviewer runs on your own API key; everything else works without one.
        </p>
      )}
    </>
  );
}
