import type { Metadata } from 'next';
import { ConnectedEditors } from '@/features/editors/connected-editors';

export const metadata: Metadata = { title: 'Connected editors' };

export default function Page() {
  return <ConnectedEditors />;
}
