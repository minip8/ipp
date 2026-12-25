import type { Metadata } from 'next';
import Link from 'next/link';
import { LandingHeader } from '@/components/landing-nav';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-bg" data-app-shell>
      <LandingHeader />
      <main className="mx-auto max-w-6xl px-4 pt-16 pb-16 sm:px-6 sm:pt-24">
        <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-2 max-w-md text-sm text-fg-muted">
          There is nothing at this address. The link may be old or mistyped.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild variant="primary">
            <Link href="/dashboard">Interviews</Link>
          </Button>
          <Button asChild>
            <Link href="/quiz">Practice</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
