import type { Metadata } from 'next';
import { LandingHeader } from '@/components/landing-nav';
import { TrialPage } from '@/features/minigames/shell/trial-page';

export const metadata: Metadata = {
  title: 'Try a one-minute test',
  description: 'Ten arithmetic questions in a minute, as in a timed assessment. No account needed.',
};

export default function TryRoute() {
  return (
    <div className="min-h-dvh bg-bg">
      <LandingHeader />
      <main>
        <TrialPage />
      </main>
    </div>
  );
}
