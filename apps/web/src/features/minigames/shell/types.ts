/**
 * What a game brings to the shell. A game lives in its own directory beside this one
 * (`../<game>/`): pure logic in `logic.ts` (generation from a seed, the run's reducer, marking),
 * tested in `logic.test.ts`, and `game.tsx`, whose default export is its `MinigameModule`. The
 * shell (`game-page.tsx`) owns everything around a run: the setup and mode choice, Start, the
 * results, recording the run, history and bests.
 */
import type { MinigameSpec } from '@ipp/contracts';
import type { ComponentType } from 'react';

export interface PlayProps<R> {
  /** One of the spec's mode ids. */
  mode: string;
  /** Everything random in the run comes from this, so a run can be replayed exactly. */
  seed: number;
  /**
   * Called once, when the run ends: by itself, by its clock, or by Stop. The result is what the
   * spec's `result` schema accepts; `null` means nothing happened worth keeping (stopped before
   * the first answer), and the shell goes back to the setup.
   */
  onOver: (result: R | null) => void;
}

export interface MinigameModule<R> {
  /** The game's spec in the contract (`@ipp/contracts`), the same object. */
  spec: MinigameSpec<R>;
  /** The run, from its countdown to its end. Fills the page: build it on `PlayFrame`. */
  Play: ComponentType<PlayProps<R>>;
  /** Under the score on the results screen: what happened in the run, and what to learn from it. */
  Review: ComponentType<{ mode: string; result: R }>;
  /** A run's line in the history, under its mode: "9 sequences · 78% recalled". */
  summarize(result: R, mode: string): string;
  /** How to play this mode, for the setup screen: two to four short sentences. */
  rules(mode: string): string[];
  /**
   * For a mode answered by typing into a field: the keyboard a phone should raise. The shell
   * focuses a stand-in field inside the Start tap (the only moment a phone lets a page open its
   * keyboard), so the keyboard is already up when the game focuses its own field. Leave it out
   * for a game played with buttons.
   */
  keyboard?(mode: string): 'decimal' | 'numeric' | 'text' | null;
}

/** A module as the shell holds it: results are checked against the spec before they reach it. */
export type AnyMinigameModule = MinigameModule<unknown>;

/**
 * The default export of a game's `game.tsx`. The shell only ever hands `Review` and `summarize`
 * a result the spec's schema has just parsed, which is what makes the cast sound.
 */
export const defineMinigameModule = <R>(m: MinigameModule<R>): AnyMinigameModule =>
  m as unknown as AnyMinigameModule;
