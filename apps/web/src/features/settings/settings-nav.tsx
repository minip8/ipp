'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const PAGES = [
  { href: '/settings/account', label: 'Account' },
  { href: '/settings/ai-key', label: 'AI key' },
  { href: '/settings/editors', label: 'Editors' },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className="mt-4 flex gap-1 border-b border-border">
      {PAGES.map((p) => {
        const here = pathname === p.href;
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={here ? 'page' : undefined}
            className={cn(
              '-mb-px flex h-10 items-center border-b-2 px-3 text-sm font-medium transition-colors',
              here ? 'border-accent text-fg' : 'border-transparent text-fg-muted hover:text-fg',
            )}
          >
            {p.label}
          </Link>
        );
      })}
    </nav>
  );
}
