'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TAB_LABEL, TABS, tabFromPath, tabHref } from '@/lib/track';
import { useTrack, useUndecided } from '@/lib/track-hooks';
import { cn } from '@/lib/utils';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';
import { TrackSwitch } from './track-switch';
import { UserMenu } from './user-menu';

export function AppHeader() {
  const pathname = usePathname();
  const track = useTrack();
  const here = useUndecided() ? null : tabFromPath(pathname);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-sm short-run:hidden print:hidden">
      <div className="mx-auto flex h-13 max-w-6xl items-center gap-1.5 px-4 max-[340px]:gap-1 max-[340px]:px-2 min-[400px]:gap-2.5 sm:gap-4 sm:px-6">
        <Logo wordmarkClassName="max-md:sr-only" />
        <TrackSwitch />
        <nav aria-label="Main" className="flex min-w-0 items-center gap-0.5">
          {TABS.map((tab) => (
            <Link
              key={tab}
              href={tabHref(track, tab)}
              aria-current={here === tab ? 'page' : undefined}
              className={cn(
                'touch-hit rounded-md px-1.5 py-1 text-sm font-medium whitespace-nowrap transition-colors max-[340px]:px-1 max-[340px]:text-xs min-[400px]:px-2.5',
                here === tab ? 'bg-surface-3 text-fg' : 'text-fg-muted hover:text-fg',
              )}
            >
              {TAB_LABEL[tab]}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <div className="max-sm:hidden">
            <ThemeToggle />
          </div>
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
