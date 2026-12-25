'use client';
import { Logo } from '@/components/logo';
import { PageError, type PageErrorProps } from '@/components/page-error';

export default function PadError(props: PageErrorProps) {
  return (
    <div className="flex min-h-dvh flex-col" data-app-shell>
      <header className="flex h-14 shrink-0 items-center px-4">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col">
        <PageError {...props} className="flex-1" />
      </main>
    </div>
  );
}
