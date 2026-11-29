/**
 * Assessment games on the server: personal bests from recorded runs. Pure, so it is unit-tested
 * without a database.
 */
import { MINIGAME_SPECS, MINIGAMES, type Minigame, type MinigameBest } from '@ipp/contracts';

/** A recorded run, reduced to what a best needs. */
export interface MinigameBestCandidate {
  game: string;
  mode: string;
  score: number;
  finishedAt: Date;
}

/**
 * The best per game and mode: the highest score, the earliest run on a tie. Ordered as the
 * contract lists the games and each game its modes; rows of a game or mode the contract no
 * longer has are ignored.
 */
export function minigameBests(rows: readonly MinigameBestCandidate[]): MinigameBest[] {
  const best = new Map<string, MinigameBestCandidate>();
  for (const r of rows) {
    const key = `${r.game}\n${r.mode}`;
    const cur = best.get(key);
    if (
      !cur ||
      r.score > cur.score ||
      (r.score === cur.score && r.finishedAt.getTime() < cur.finishedAt.getTime())
    )
      best.set(key, r);
  }
  const out: MinigameBest[] = [];
  for (const game of MINIGAMES)
    for (const mode of MINIGAME_SPECS[game].modes) {
      const b = best.get(`${game}\n${mode.id}`);
      if (b)
        out.push({ game, mode: mode.id, score: b.score, finishedAt: b.finishedAt.toISOString() });
    }
  return out;
}

export const bestsOfGame = (bests: readonly MinigameBest[], game: Minigame) =>
  bests.filter((b) => b.game === game);
