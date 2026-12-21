import { redirect } from 'next/navigation';
import { GAMES_HREF } from '@/lib/track';

export default function GamesRoute() {
  redirect(GAMES_HREF);
}
