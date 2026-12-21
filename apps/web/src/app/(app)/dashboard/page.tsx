import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HomeRedirect } from '@/features/track/home-redirect';

export const metadata: Metadata = { title: 'Interviews' };

export default function DashboardPage() {
  return (
    <Suspense>
      <HomeRedirect />
    </Suspense>
  );
}
