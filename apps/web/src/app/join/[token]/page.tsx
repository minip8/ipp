import type { Metadata } from 'next';
import { Suspense } from 'react';
import { JoinPad } from '@/components/join-pad';

/** Shown by whatever app the link is pasted into: nothing of the interview itself or its host. */
export const metadata: Metadata = {
  title: 'Join interview',
  description: 'You are invited to an interview. Open the link to join it in your browser.',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <Suspense>
      <JoinPad token={token} />
    </Suspense>
  );
}
