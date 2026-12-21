import type { ReactNode } from 'react';
import { RememberTrack } from '@/components/remember-track';

export default function QuantLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <RememberTrack track="quant" />
      {children}
    </>
  );
}
