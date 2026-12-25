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

const LONG_MS = 10 * 60_000;

/** For a game whose mode was never chosen: its first, unless that alone would fill the sitting. */
function defaultMode(game: Minigame): string {
  const { modes, maxElapsedMs } = MINIGAME_SPECS[game];
  const ids = modes.map((m) => m.id);
  return ids.reduce((a, b) =>
    maxElapsedMs(a) > LONG_MS && maxElapsedMs(b) < maxElapsedMs(a) ? b : a,
  );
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
    const chosen = {
      [game]: defaultMode(game),
      ...(storedModes as Record<string, unknown> | null),
    };
    return { game, mode: rememberedMode(MINIGAME_SPECS[game], chosen) };
  });
}
