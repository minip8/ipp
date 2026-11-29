import { isMinigame, MINIGAME_SPECS } from '@ipp/contracts';
import type { Metadata } from 'next';
import { MinigamePage, UnknownGame } from '@/features/minigames/shell/game-page';

type Props = { params: Promise<{ game: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { game } = await params;
  return { title: isMinigame(game) ? MINIGAME_SPECS[game].title : 'Assessment games' };
}

export default async function GameRoute({ params }: Props) {
  const { game } = await params;
  // Keyed by game: a run, its mode and its results belong to one game.
  return isMinigame(game) ? <MinigamePage key={game} game={game} /> : <UnknownGame />;
}
