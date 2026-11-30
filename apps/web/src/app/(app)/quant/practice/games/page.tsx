import { redirect } from 'next/navigation';
import { GAMES_HREF } from '@/lib/track';

/** The games are a view of Practice (`?view=games`); this was their own page once. */
export default function GamesRoute() {
  redirect(GAMES_HREF);
}
