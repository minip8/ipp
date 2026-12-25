import type { Metadata } from 'next';
import { MixedSetPage } from '@/features/minigames/shell/mixed-set-page';

export const metadata: Metadata = { title: 'Mixed set' };

export default function MixedSetRoute() {
  return <MixedSetPage />;
}
