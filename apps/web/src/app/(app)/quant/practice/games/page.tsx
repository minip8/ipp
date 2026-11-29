import type { Metadata } from 'next';
import { MinigameLobby } from '@/features/minigames/shell/lobby';

export const metadata: Metadata = { title: 'Assessment games' };

export default function GamesRoute() {
  return <MinigameLobby />;
}
