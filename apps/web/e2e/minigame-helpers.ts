import type { Minigame } from '@ipp/contracts';
import { expect, type Page } from '@playwright/test';

export const MODES_KEY = 'ipp:minigame-modes';
export const COUNTDOWN_MS = 3000;

export const gamePath = (game: Minigame, seed?: number) =>
  `/quant/practice/games/${game}${seed === undefined ? '' : `?seed=${seed}`}`;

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

export async function pauseClock(page: Page) {
  const at = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(at + 1000);
}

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

export async function finished(page: Page) {
  await expect(results(page)).toBeVisible();
  await page.clock.resume();
}
