import { describe, expect, it } from 'vitest';
import {
  defineMinigame,
  digitSpan,
  isMinigame,
  isNewMinigameBest,
  MINIGAME_GRACE_MS,
  MINIGAME_GROUPS,
  MINIGAME_SPECS,
  MINIGAMES,
  minigameScore,
  RecordMinigameRunRequest,
} from '../src';

const trials = [
  { shown: '123', typed: '123' },
  { shown: '4567', typed: '0' },
  { shown: '8901', typed: '0' },
];
const run = { game: 'digit-span', mode: 'forward', result: { trials }, elapsedMs: 30_000 };

describe('every game', () => {
  it('is registered under its own id with usable modes, text and limits', () => {
    expect(Object.keys(MINIGAME_SPECS).sort()).toEqual([...MINIGAMES].sort());
    const titles = new Set<string>();
    for (const game of MINIGAMES) {
      const spec = MINIGAME_SPECS[game];
      expect(spec.id).toBe(game);
      expect(MINIGAME_GROUPS).toContain(spec.group);
      expect(spec.title.length).toBeGreaterThan(2);
      expect(spec.blurb.length).toBeGreaterThan(10);
      expect(spec.blurb.length).toBeLessThanOrEqual(120);
      expect(spec.scoreUnit).toMatch(/^[a-z ]+$/);
      expect(titles.has(spec.title)).toBe(false);
      titles.add(spec.title);
      for (const mode of spec.modes) {
        expect(mode.label.length).toBeGreaterThan(0);
        expect(mode.hint.length).toBeGreaterThan(5);
        const longest = spec.maxElapsedMs(mode.id);
        expect(longest).toBeGreaterThan(10_000);
        expect(longest).toBeLessThanOrEqual(3_600_000);
      }
      // Whatever a game takes, it does not take nothing or junk.
      for (const junk of [null, undefined, 'x', 3, [], {}])
        expect(spec.result.safeParse(junk).success, `${game} ${JSON.stringify(junk)}`).toBe(false);
    }
    expect(isMinigame('tower')).toBe(true);
    expect(isMinigame('chess')).toBe(false);
    expect(isMinigame(3)).toBe(false);
  });

  it('refuses mode ids that are not ids, or listed twice', () => {
    const base = { ...digitSpan };
    expect(() =>
      defineMinigame({ ...base, modes: [{ id: 'Two Words', label: 'x', hint: 'y' }] }),
    ).toThrow(/not a mode id/);
    expect(() =>
      defineMinigame({
        ...base,
        modes: [
          { id: 'a', label: 'x', hint: 'y' },
          { id: 'a', label: 'x', hint: 'y' },
        ],
      }),
    ).toThrow(/listed twice/);
  });
});

describe('recording a run', () => {
  it('accepts a run of its game and mode, dropping what the game does not report', () => {
    const parsed = RecordMinigameRunRequest.parse({
      ...run,
      score: 99,
      result: { trials: trials.map((t) => ({ ...t, extra: 1 })), more: true },
    });
    expect(parsed).toEqual(run);
    expect(minigameScore('digit-span', 'forward', parsed.result)).toBe(3);
  });

  it('refuses an unknown game or mode, a run past its longest, and a result the game refuses', () => {
    const bad = (over: object) =>
      expect(RecordMinigameRunRequest.safeParse({ ...run, ...over }).success).toBe(false);
    bad({ game: 'chess' });
    bad({ mode: 'sideways' });
    bad({ mode: '' });
    bad({ elapsedMs: -1 });
    bad({ elapsedMs: 1.5 });
    bad({ elapsedMs: digitSpan.maxElapsedMs('forward') + MINIGAME_GRACE_MS + 1 });
    bad({ result: { trials: [] } });
    bad({ result: undefined });
    // The game's own check: not its staircase.
    bad({ result: { trials: [{ shown: '12345', typed: '12345' }] } });
    expect(
      RecordMinigameRunRequest.safeParse({
        ...run,
        elapsedMs: digitSpan.maxElapsedMs('forward') + MINIGAME_GRACE_MS,
      }).success,
    ).toBe(true);
  });

  it('names what is wrong with a result', () => {
    const res = RecordMinigameRunRequest.safeParse({
      ...run,
      result: { trials: [{ shown: '12', typed: 'x' }] },
    });
    expect(res.success).toBe(false);
    expect(res.error?.issues.every((i) => i.path[0] === 'result')).toBe(true);
  });

  it('counts a first run as a best only above nothing, and later ones only when higher', () => {
    expect(isNewMinigameBest(5, null)).toBe(true);
    expect(isNewMinigameBest(0, null)).toBe(false);
    expect(isNewMinigameBest(-2, null)).toBe(false);
    expect(isNewMinigameBest(5, 5)).toBe(false);
    expect(isNewMinigameBest(6, 5)).toBe(true);
    expect(isNewMinigameBest(-1, -3)).toBe(true);
  });
});
