import { type ReactNode, Suspense } from 'react';
import { AppHeader } from '@/components/app-header';
import { AuthGate } from '@/components/auth-gate';
import { OfflineBar } from '@/components/connection-notices';
import { PageSkeleton } from '@/components/page-skeleton';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh" data-app-shell>
      <OfflineBar />
      <AppHeader />
      <main>
        <Suspense fallback={<PageSkeleton />}>
          <AuthGate fallback={<PageSkeleton />}>{children}</AuthGate>
        </Suspense>
      </main>
    </div>
  );
}
