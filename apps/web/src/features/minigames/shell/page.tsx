import { ChevronLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { GAMES_HREF } from '@/lib/track';

export const PAGE =
  'mx-auto max-w-6xl px-4 pt-8 pb-[calc(2rem_+_env(safe-area-inset-bottom))] sm:px-6';

export function BackToGames() {
  return (
    <Link
      href={GAMES_HREF}
      className="-ml-1 inline-flex items-center gap-0.5 rounded-sm text-sm text-fg-muted transition-colors hover:text-fg"
    >
      <ChevronLeftIcon className="size-4" aria-hidden />
      Games
    </Link>
  );
}
