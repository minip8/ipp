import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HomeRedirect } from '@/features/track/home-redirect';

export const metadata: Metadata = { title: 'New interview' };

export default function NewPage() {
  return (
    <Suspense>
      <HomeRedirect />
    </Suspense>
  );
}
