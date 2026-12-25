import { MINIGAME_GROUPS, MINIGAME_SPECS, MINIGAMES, type Minigame } from '@ipp/contracts';
import { describe, expect, it } from 'vitest';
import { mixedSet } from './mixed-set';

const played = (at: Partial<Record<Minigame, number>>) => ({
  games: Object.entries(at).map(([game, t]) => ({
    game: game as Minigame,
    runs: 1,
    lastPlayedAt: new Date(t).toISOString(),
    bests: [],
  })),
});

describe('mixedSet', () => {
  it('takes one game of every group, those never played first', () => {
    const set = mixedSet(played({ 'arithmetic-sprint': 5, 'digit-span': 5 }), null);
    expect(set.map((g) => MINIGAME_SPECS[g.game].group)).toEqual([...MINIGAME_GROUPS]);
    expect(set.map((g) => g.game)).not.toContain('arithmetic-sprint');
    expect(set.map((g) => g.game)).not.toContain('digit-span');
  });

  it('comes round to every game when each set is played', () => {
    const at: Partial<Record<Minigame, number>> = {};
    for (let round = 1; round <= MINIGAMES.length; round++)
      for (const g of mixedSet(played(at), null)) at[g.game] = round;
    expect(Object.keys(at).sort()).toEqual([...MINIGAMES].sort());
  });

  it('keeps the mode last chosen, and only a mode the game has', () => {
    const stored = { 'arithmetic-sprint': 'typed-50', 'digit-span': 'gone' };
    const modes = Object.fromEntries(mixedSet({ games: [] }, stored).map((g) => [g.game, g.mode]));
    expect(modes['arithmetic-sprint']).toBe('typed-50');
    expect(modes['digit-span']).toBe('forward');
  });

  it('does not fill the sitting with one long test, unless it was chosen', () => {
    const others = MINIGAMES.filter(
      (g) => MINIGAME_SPECS[g].group === MINIGAME_SPECS.sequences.group,
    );
    const overview = played(Object.fromEntries(others.map((g) => [g, g === 'sequences' ? 1 : 2])));
    const modeOf = (stored: unknown) =>
      mixedSet(overview, stored).find((g) => g.game === 'sequences')?.mode ?? '';
    const { maxElapsedMs } = MINIGAME_SPECS.sequences;
    expect(maxElapsedMs(modeOf(null))).toBeLessThan(maxElapsedMs('standard'));
    expect(modeOf({ sequences: 'standard' })).toBe('standard');
  });
});
