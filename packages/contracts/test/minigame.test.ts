import { describe, expect, it } from 'vitest';
import {
  ARITHMETIC_SPRINT_TRIAL,
  digitSpan,
  isMinigame,
  MINIGAME_GRACE_MS,
  MINIGAME_GROUPS,
  MINIGAME_SPECS,
  MINIGAME_UNTIMED_MS,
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
        expect(longest).toBeLessThanOrEqual(MINIGAME_UNTIMED_MS);
      }
      for (const junk of [null, undefined, 'x', 3, [], {}])
        expect(spec.result.safeParse(junk).success, `${game} ${JSON.stringify(junk)}`).toBe(false);
    }
    expect(isMinigame('tower')).toBe(true);
    expect(isMinigame('chess')).toBe(false);
    expect(isMinigame(3)).toBe(false);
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
    // Played on the public page only.
    bad({ game: 'arithmetic-sprint', mode: ARITHMETIC_SPRINT_TRIAL });
    bad({ elapsedMs: -1 });
    bad({ elapsedMs: 1.5 });
    bad({ elapsedMs: digitSpan.maxElapsedMs('forward') + MINIGAME_GRACE_MS + 1 });
    bad({ result: { trials: [] } });
    bad({ result: undefined });
    bad({ result: { trials: [{ shown: '12345', typed: '12345' }] } });
    expect(
      RecordMinigameRunRequest.safeParse({
        ...run,
        elapsedMs: digitSpan.maxElapsedMs('forward') + MINIGAME_GRACE_MS,
      }).success,
    ).toBe(true);
  });
});
