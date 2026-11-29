/**
 * Visual review screenshots for order book: the setup, a small puzzle being traded, a wrong
 * submission's note, the mark of a solve, a puzzle of five instruments part-traded (on a phone
 * the panel sticks to the bottom), and the results. Run with
 * SCREENS=1 playwright test screens-minigame-order-book.
 */
import { orderBookFindArbitrage } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { puzzleAt } from '../src/features/minigames/order-book/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 2024;

async function trade(page: Page, position: readonly number[]) {
  for (const [i, q] of position.entries())
    for (let n = 0; n < Math.abs(q); n++)
      await page.getByTestId(q > 0 ? `ob-buy-${i}` : `ob-sell-${i}`).click();
}

async function solve(page: Page, index: number) {
  const found = orderBookFindArbitrage(puzzleAt(SEED, index, 'standard').instruments);
  if (found) {
    await trade(page, found.position);
    await page.getByTestId('ob-submit').click();
  } else await page.getByTestId('ob-none').click();
}

for (const width of WIDTHS) {
  test.describe(`order book at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page);
      await rememberMode(page, 'order-book', 'standard');
      await page.goto(gamePath('order-book', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-order-book-setup', { fullPage: true });

      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      const first = orderBookFindArbitrage(puzzleAt(SEED, 0, 'standard').instruments);
      if (!first) throw new Error('the first puzzle of this seed has an arbitrage');
      // Half the answer: the bundle leg only.
      const bundleLeg = first.position.map((q, i) => (i === first.position.length - 1 ? q : 0));
      await trade(page, bundleLeg);
      await shoot(page, 'mg-order-book-trading');
      await page.getByTestId('ob-submit').click();
      await shoot(page, 'mg-order-book-wrong');
      await page.getByTestId('ob-clear').click();
      await trade(page, first.position);
      await page.getByTestId('ob-submit').click();
      await shoot(page, 'mg-order-book-solved');
      await page.clock.runFor(1000);

      for (const i of [1, 2, 3, 4]) {
        if (i === 2) await page.getByTestId('ob-skip').click();
        else await solve(page, i);
        await page.clock.runFor(1000);
      }
      // Puzzle 6: three products and two bundles.
      const big = orderBookFindArbitrage(puzzleAt(SEED, 5, 'standard').instruments);
      if (big)
        await trade(
          page,
          big.position.map((q, i) => (i < 3 ? 0 : q)),
        );
      await shoot(page, 'mg-order-book-large');
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-order-book-results', { fullPage: true });
    });
  });
}
