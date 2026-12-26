import { BackLink } from '@/components/back-link';
import { GAMES_HREF } from '@/lib/track';

export const PAGE =
  'mx-auto max-w-6xl px-4 pt-8 pb-[calc(2rem_+_env(safe-area-inset-bottom))] sm:px-6';

export function BackToGames() {
  return <BackLink href={GAMES_HREF}>Games</BackLink>;
}
