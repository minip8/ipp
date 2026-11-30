/**
 * Visual review screenshots for the assessment games' shell and digit span: the lobby, a game's
 * setup, the run (countdown, a digit, recall, the mark) and the results. Run with
 * SCREENS=1 playwright test screens-minigames (`ONLY=mg-lobby` narrows it). Each other game has
 * its own screens-minigame-<game>.spec.ts.
 */
import { expect, test } from '@playwright/test';
import { sequenceAt } from '../src/features/minigames/digit-span/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const ONLY = process.env.ONLY?.split(',');
const want = (name: string) => !ONLY || ONLY.some((o) => name.includes(o));
const SEED = 2024;

for (const width of WIDTHS) {
  test.describe(`assessment games at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('lobby, setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page);
      if (want('mg-lobby')) {
        await page.goto('/quant/practice?view=games');
        await page.getByTestId('mg-card-digit-span').getByText('Best').waitFor();
        await shoot(page, 'mg-lobby', { fullPage: true });
      }
      if (want('mg-setup')) {
        await page.goto(gamePath('digit-span'));
        await page.getByTestId('mg-runs').waitFor();
        await page.getByTestId('mg-rules').waitFor();
        await shoot(page, 'mg-setup', { fullPage: true });
      }
      if (!want('mg-span')) return;
      await page.goto(gamePath('digit-span', SEED));
      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-span-countdown');
      await page.clock.runFor(3000);
      await expect(page.getByTestId('span-digit')).toHaveText(sequenceAt(SEED, 0, 3)[0] ?? '');
      await shoot(page, 'mg-span-digit');
      for (const [i, length] of [3, 4, 5].entries()) {
        await page.clock.runFor(length * 1000);
        const shown = sequenceAt(SEED, i, length);
        await page.keyboard.type(i === 2 ? shown.slice(0, 3) : shown);
        if (i === 2) {
          await shoot(page, 'mg-span-recall');
          await page.keyboard.type('00');
        }
        await page.keyboard.press('Enter');
        if (i === 2) await shoot(page, 'mg-span-mark');
        await page.clock.runFor(1500);
      }
      await page.clock.runFor(5000);
      await page.keyboard.type('1');
      await page.keyboard.press('Enter');
      await page.clock.runFor(1500);
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-span-results', { fullPage: true });
    });
  });
}
