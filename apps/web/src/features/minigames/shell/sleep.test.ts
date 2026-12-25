import { MINIGAME_SPECS, MINIGAMES, type Minigame, RecordMinigameRunRequest } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { COUNTDOWN_MS } from './logic';

interface GameLogic {
  initRun(mode: string, seed: number, now: number): unknown;
  runReducer(s: unknown, a: { type: 'tick' | 'stop'; now: number }): unknown;
  resultOf(s: unknown): unknown;
}
const LOGIC = import.meta.glob<GameLogic>('../*/logic.ts', { eager: true });
const logicOf = (game: Minigame) => LOGIC[`../${game}/logic.ts`] as GameLogic;

describe('a run the device slept through', () => {
  it.each(MINIGAMES)('%s: what is left of it can be recorded', (game) => {
    const { initRun, runReducer, resultOf } = logicOf(game);
    const spec = MINIGAME_SPECS[game];
    const problems: string[] = [];
    for (const { id: mode } of spec.modes)
      for (let seed = 1; seed <= 10; seed++)
        for (const before of [1000, COUNTDOWN_MS + 20_123.4])
          for (const slept of [180_000, 5 * 3_600_000, 30 * 3_600_000]) {
            let s = initRun(mode, seed, 0.6);
            for (let t = 100; t < before; t += 100) s = runReducer(s, { type: 'tick', now: t });
            s = runReducer(s, { type: 'tick', now: before + slept });
            s = runReducer(s, { type: 'tick', now: before + slept + 100 });
            s = runReducer(s, { type: 'stop', now: before + slept + 200 });
            const result = resultOf(s);
            if (result === null) continue;
            const elapsedMs = Math.min(spec.maxElapsedMs(mode), Math.round(before + slept + 200));
            const sent = JSON.parse(JSON.stringify({ game, mode, result, elapsedMs }));
            const parsed = RecordMinigameRunRequest.safeParse(sent);
            if (!parsed.success)
              problems.push(
                `${mode} seed ${seed} ${before}+${slept}: ${parsed.error.issues[0]?.message}`,
              );
          }
    expect(problems.slice(0, 5)).toEqual([]);
  });
});
