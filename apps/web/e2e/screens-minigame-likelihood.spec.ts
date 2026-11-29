/**
 * Visual review screenshots for likelihood ranking: the setup, the run (the countdown, a fresh
 * question, two cards ranked, the mark with the chances revealed) and the results. Run with
 * SCREENS=1 playwright test screens-minigame-likelihood.
 */
import { expect, test } from '@playwright/test';
import { dealRun, LETTERS, rightOrderOf } from '../src/features/minigames/likelihood/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 2024;

for (const width of WIDTHS) {
  test.describe(`likelihood ranking at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'likelihood', 'standard');
      await page.goto(gamePath('likelihood', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-likelihood-setup', { fullPage: true });

      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-likelihood-countdown');
      await page.clock.runFor(3000);
      await shoot(page, 'mg-likelihood-question');

      const deal = dealRun(SEED, 'standard');
      for (let i = 0; i < 6; i++) {
        const t = deal[i];
        if (!t) break;
        const [a = 0, b = 1] = rightOrderOf(t);
        // Every third one wrong: the top two swapped.
        const order = i % 3 === 1 ? [b, a] : [a, b];
        await page.clock.runFor(4000);
        await page.keyboard.press(LETTERS[order[0] ?? 0] ?? 'A');
        if (i === 0) await shoot(page, 'mg-likelihood-one-ranked');
        await page.keyboard.press(LETTERS[order[1] ?? 0] ?? 'A');
        if (i === 0) await shoot(page, 'mg-likelihood-ranked');
        await page.keyboard.press('Enter');
        if (i === 0) await shoot(page, 'mg-likelihood-right');
        if (i === 1) await shoot(page, 'mg-likelihood-wrong');
        await page.clock.runFor(2100);
      }
      await page.keyboard.press('s');
      await page.clock.runFor(2100);
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-likelihood-results', { fullPage: true });
    });
  });
}
