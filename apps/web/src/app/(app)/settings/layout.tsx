import type { ReactNode } from 'react';
import { SettingsNav } from '@/features/settings/settings-nav';

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
      <SettingsNav />
      <div className="mt-6">{children}</div>
    </div>
  );
}
