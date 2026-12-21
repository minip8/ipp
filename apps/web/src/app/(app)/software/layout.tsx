import type { ReactNode } from 'react';
import { RememberTrack } from '@/components/remember-track';

export default function SoftwareLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <RememberTrack track="software" />
      {children}
    </>
  );
}
