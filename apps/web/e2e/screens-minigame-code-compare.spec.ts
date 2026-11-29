/**
 * Visual review screenshots for code compare: the setup, a first round, a round under the mark
 * of a wrong pick, a late round with a ten-character code, and the results. Run with
 * SCREENS=1 playwright test screens-minigame-code-compare.
 */
import { expect, test } from '@playwright/test';
import { roundAt } from '../src/features/minigames/code-compare/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

for (const width of WIDTHS) {
  test.describe(`code compare at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, rounds and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await page.goto(gamePath('code-compare', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-code-compare-setup', { fullPage: true });
      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      await expect(page.getByTestId('cc-reference')).toHaveText(roundAt(SEED, 0).reference);
      await page.clock.runFor(1500);
      await shoot(page, 'mg-code-compare-round');
      for (let i = 0; i < 30; i++) {
        const r = roundAt(SEED, i);
        await expect(page.getByTestId('cc-reference')).toHaveText(r.reference);
        if (i === 2) {
          await page.clock.runFor(800);
          await shoot(page, 'mg-code-compare-marked');
        }
        if (i === 27) {
          await page.clock.runFor(1200);
          await shoot(page, 'mg-code-compare-late');
        }
        const wrong = i % 4 === 1 || i % 9 === 5;
        await page.keyboard.press(String(((wrong ? r.answer + 1 : r.answer) % 4) + 1));
        if (i < 29) await page.clock.runFor(360);
      }
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-code-compare-results', { fullPage: true });
    });
  });
}
