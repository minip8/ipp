import type { ReactNode } from 'react';
import { Logo } from './logo';

export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg" data-app-shell>
      <header className="flex h-14 shrink-0 items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pt-[4vh] pb-16 sm:pt-[8vh]">
        <div className="w-full max-w-[380px]">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
