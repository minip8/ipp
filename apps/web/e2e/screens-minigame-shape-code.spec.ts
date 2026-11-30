/**
 * Visual review screenshots for shape code: the setup, a single item with the mark of the last
 * answer, a chain of three with its hidden code, and the results with missed items worked
 * through. Run with SCREENS=1 playwright test screens-minigame-shape-code.
 */
import { SHAPE_CODE_CHAINED_PAIRS } from '@ipp/contracts';
import { test } from '@playwright/test';
import { deckOf, type Question } from '../src/features/minigames/shape-code/logic';
import { setup, shoot } from './helpers';
import { begin, gamePath } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

for (const width of WIDTHS) {
  test.describe(`shape code at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('single: setup, an item, the results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await page.goto(gamePath('shape-code'));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-shape-code-setup', { fullPage: true });

      await begin(page, 'shape-code', SEED, 'single');
      const deck = deckOf('single', SEED);
      await shoot(page, 'mg-shape-code-first');
      for (let i = 0; i < 6; i++) {
        const q = deck[i] as Question;
        await page.clock.runFor(3000);
        if (i === 4) await page.keyboard.press('s');
        else await page.keyboard.press(String((((i === 1 ? 1 : 0) + q.answer) % 4) + 1));
      }
      await shoot(page, 'mg-shape-code-play');
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-shape-code-results', { fullPage: true });
    });

    test('chained: a chain of three, and its review', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await begin(page, 'shape-code', SEED, 'chained');
      const deck = deckOf('chained', SEED);
      await shoot(page, 'mg-shape-code-chain-two');
      for (let i = 0; i < SHAPE_CODE_CHAINED_PAIRS + 2; i++) {
        const q = deck[i] as Question;
        await page.clock.runFor(8000);
        await page.keyboard.press(String((((i % 3 === 0 ? 1 : 0) + q.answer) % 4) + 1));
      }
      await shoot(page, 'mg-shape-code-chain-three');
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-shape-code-chain-results', { fullPage: true });
    });
  });
}
