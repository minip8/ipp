import type { Metadata } from 'next';
import { type ReactNode, Suspense } from 'react';
import { AppHeader } from '@/components/app-header';
import { AuthGate } from '@/components/auth-gate';
import { OfflineBar } from '@/components/connection-notices';
import { PageSkeleton } from '@/components/page-skeleton';

export const metadata: Metadata = { robots: { index: false } };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh" data-app-shell>
      <a
        href="#content"
        className="fixed top-2 left-2 z-50 rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-fg shadow-overlay not-focus:sr-only"
      >
        Skip to content
      </a>
      <OfflineBar />
      <AppHeader />
      <main id="content" tabIndex={-1} className="outline-none">
        <Suspense fallback={<PageSkeleton />}>
          <AuthGate fallback={<PageSkeleton />}>{children}</AuthGate>
        </Suspense>
      </main>
    </div>
  );
}
