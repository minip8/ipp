import {
  MINIGAME_GROUPS,
  MINIGAME_SPECS,
  MINIGAMES,
  type Minigame,
  type MinigameOverview,
} from '@ipp/contracts';
import { rememberedMode } from './logic';

export interface SetGame {
  game: Minigame;
  mode: string;
}

/** One game of each group, the least recently played, in the mode last chosen for it. */
export function mixedSet(overview: MinigameOverview, storedModes: unknown): SetGame[] {
  const playedAt = (game: Minigame) => {
    const played = overview.games.find((g) => g.game === game);
    return played ? Date.parse(played.lastPlayedAt) : Number.NEGATIVE_INFINITY;
  };
  return MINIGAME_GROUPS.map((group) => {
    const game = MINIGAMES.filter((g) => MINIGAME_SPECS[g].group === group).reduce((a, b) =>
      playedAt(b) < playedAt(a) ? b : a,
    );
    return { game, mode: rememberedMode(MINIGAME_SPECS[game], storedModes) };
  });
}
