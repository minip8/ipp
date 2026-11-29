/**
 * What every game's browser spec starts from: opening a game with a seed and a mode, pressing
 * Start, waiting out the countdown, and reading the results screen.
 *
 * The run's time is the test's. A spec installs the fake clock first (`page.clock.install()`),
 * and `begin` pauses it before Start: from then on no time passes in the page except what the
 * spec gives it with `page.clock.runFor(ms)`, which fires the timers on the way (`fastForward`
 * jumps, firing each due timer once). Without the pause an installed clock still runs in real
 * time, and a game timed in tenths of a second would be a flaky test. Everything a run shows
 * must be computed in the spec from the game's own `logic.ts` and the seed, never hard-coded.
 * When the run ends, call `finished(page)`: it waits for the results and lets the clock run
 * again, which the save needs.
 */
import type { Minigame } from '@ipp/contracts';
import { expect, type Page } from '@playwright/test';

export const MODES_KEY = 'ipp:minigame-modes';
export const COUNTDOWN_MS = 3000;

export const gamePath = (game: Minigame, seed?: number) =>
  `/quant/practice/games/${game}${seed === undefined ? '' : `?seed=${seed}`}`;

/** Remember a mode for a game in this browser before the page loads (once, not on reloads). */
export async function rememberMode(page: Page, game: Minigame, mode: string) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('mg-seeded')) {
        localStorage.setItem(key, value);
        sessionStorage.setItem('mg-seeded', '1');
      }
    },
    [MODES_KEY, JSON.stringify({ [game]: mode })] as const,
  );
}

/** Stop the page's (installed) clock where it is: only `runFor` and `fastForward` move it on. */
export async function pauseClock(page: Page) {
  const at = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(at + 1000);
}

/**
 * Open a game with a seed and a mode, pause the clock, press Start and wait out the 3-2-1. When
 * this returns the countdown has just ended: the run's first screen is up and its clock is at 0.
 */
export async function begin(page: Page, game: Minigame, seed: number, mode?: string) {
  if (mode) await rememberMode(page, game, mode);
  await page.goto(gamePath(game, seed));
  const start = page.getByRole('button', { name: 'Start' });
  await expect(start).toBeEnabled();
  await pauseClock(page);
  await start.click();
  await expect(page.getByTestId('mg-countdown')).toBeVisible();
  await page.clock.runFor(COUNTDOWN_MS);
  await expect(page.getByTestId('mg-countdown')).toBeHidden();
}

export const results = (page: Page) => page.getByTestId('mg-results');
export const resultScore = (page: Page) => page.getByTestId('mg-result-score');

/**
 * The run is over and its results are up. Lets the clock run again: saving the run and showing
 * that it was saved wait on timers (the query library's), which a paused clock never fires.
 * Call it before expecting anything of the results beyond the score and the review.
 */
export async function finished(page: Page) {
  await expect(results(page)).toBeVisible();
  await page.clock.resume();
}
