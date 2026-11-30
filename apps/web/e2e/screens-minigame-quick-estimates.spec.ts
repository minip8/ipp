/**
 * Visual review screenshots for quick estimates: the setup, an item with its answer typed and
 * read back, a note, a long rates item, marks of a close and a far answer, and the results.
 * Run with SCREENS=1 playwright test screens-minigame-quick-estimates.
 */
import { expect, test } from '@playwright/test';
import { deckFor } from '../src/features/minigames/quick-estimates/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

for (const width of WIDTHS) {
  test.describe(`quick estimates at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await page.goto(gamePath('quick-estimates', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-quick-estimates-setup', { fullPage: true });

      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      const deck = deckFor('standard', SEED);
      let shotLong = false;
      for (const [i, q] of deck.entries()) {
        await expect(page.getByTestId('qe-question')).toHaveText(q.text);
        if (i === 0) {
          await page.keyboard.type('abc');
          await page.keyboard.press('Enter');
          await shoot(page, 'mg-quick-estimates-note');
          await page.getByTestId('qe-answer').fill('');
        }
        const far = i % 4 === 3;
        const value = q.rule === 'exact' ? q.truth + (far ? 9 : 0) : q.truth * (far ? 2.6 : 1.04);
        const text = q.rule === 'exact' ? String(value) : value.toPrecision(3);
        await page.keyboard.type(text);
        if (q.text.length > 60 && !shotLong) {
          shotLong = true;
          await shoot(page, 'mg-quick-estimates-long');
        }
        if (i === 1) await shoot(page, 'mg-quick-estimates-typed');
        await page.keyboard.press('Enter');
        if (i === 1 || i === 3) await shoot(page, `mg-quick-estimates-mark-${i}`);
        await page.clock.runFor(2000);
      }
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-quick-estimates-results', { fullPage: true });
    });
  });
}
