/**
 * Visual review screenshots for interval estimation: the setup, a text question with its
 * fields typed, a dots question, a note, a mark, and the results. Run with
 * SCREENS=1 playwright test screens-minigame-intervals.
 */
import { expect, test } from '@playwright/test';
import { deckFor } from '../src/features/minigames/intervals/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

for (const width of WIDTHS) {
  test.describe(`interval estimation at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await page.goto(gamePath('intervals', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-intervals-setup', { fullPage: true });

      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      const deck = deckFor('mixed', SEED);
      let shotDots = false;
      for (const [i, q] of deck.entries()) {
        await expect(page.getByTestId('iv-question')).toHaveText(q.text);
        if (q.kind === 'dots' && !shotDots) {
          shotDots = true;
          await shoot(page, 'mg-intervals-dots');
        }
        const near = i % 4 === 3 ? 1.3 : 1;
        const lo = (q.truth * 0.8 * near).toFixed(q.decimals);
        const hi = (q.truth * 1.15 * near).toFixed(q.decimals);
        if (i === 0) {
          await page.keyboard.type(hi);
          await page.keyboard.press('Enter');
          await page.keyboard.type(lo);
          await page.keyboard.press('Enter');
          await shoot(page, 'mg-intervals-note');
          await page.getByTestId('iv-lo').fill('');
          await page.getByTestId('iv-hi').fill('');
          await page.getByTestId('iv-lo').focus();
        }
        await page.keyboard.type(lo);
        await page.keyboard.press('Enter');
        await page.keyboard.type(hi);
        if (i === 1) await shoot(page, 'mg-intervals-typed');
        await page.keyboard.press('Enter');
        if (i === 1 || i === 3) await shoot(page, `mg-intervals-mark-${i}`);
        await page.clock.runFor(1500);
      }
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-intervals-results', { fullPage: true });
    });
  });
}
