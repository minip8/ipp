/**
 * Visual review screenshots for target number: the setup, a puzzle (fresh, a tile and an
 * operator chosen, a fraction made, a wrong last tile), a timed-out puzzle with its solution, and
 * the results. Run with SCREENS=1 playwright test screens-minigame-target-number.
 */
import { expect, test } from '@playwright/test';
import { deckFor, tapsFor } from '../src/features/minigames/target-number/logic';
import { simplest, solve } from '../src/features/minigames/target-number/solver';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;
const LABEL = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide' } as const;

for (const width of WIDTHS) {
  test.describe(`target number at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, puzzles and results', async ({ page }) => {
      await page.clock.install();
      await setup(page);
      await page.goto(gamePath('target-number', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-target-number-setup', { fullPage: true });

      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      await page.getByTestId('tn-target').waitFor();
      await page.clock.runFor(4000);
      await shoot(page, 'mg-target-number-puzzle');

      // Two tiles whose quotient is a fraction.
      const nums = deckFor('twenty-four', SEED)[0]?.numbers ?? [];
      let pair = [0, 1];
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          if (i !== j && (nums[i] ?? 1) % (nums[j] ?? 1) !== 0) pair = [i, j];
      await page.getByTestId(`tn-tile-${pair[0]}`).click();
      await page.getByTestId('tn-op-divide').click();
      await shoot(page, 'mg-target-number-selected');
      await page.getByTestId(`tn-tile-${pair[1]}`).click();
      await shoot(page, 'mg-target-number-merged');

      await page.getByTestId('tn-reset').click();
      for (let i = 0; i < 3; i++) {
        await page.getByTestId('tn-tile-0').click();
        await page.getByTestId('tn-op-add').click();
        await page.getByTestId('tn-tile-1').click();
      }
      await page.clock.runFor(14_000);
      await shoot(page, 'mg-target-number-wrong');

      // Solve the first, then let the second run out.
      await page.getByTestId('tn-reset').click();
      const deck = deckFor('twenty-four', SEED);
      const first = deck[0];
      const best = first && simplest(solve(first.numbers, first.target).solutions);
      if (!first || !best) throw new Error('unsolvable');
      for (const t of tapsFor(first.numbers, best)) {
        await page.getByTestId(`tn-tile-${t.a}`).click();
        await page.getByTestId(`tn-op-${LABEL[t.op]}`).click();
        await page.getByTestId(`tn-tile-${t.b}`).click();
      }
      await shoot(page, 'mg-target-number-solved');
      await page.clock.runFor(1300 + 60_100);
      await shoot(page, 'mg-target-number-timeout');
      await page.clock.runFor(1300);
      await page.clock.runFor(16_000);
      await page.keyboard.type('s');
      await page.clock.runFor(1300);
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-target-number-results', { fullPage: true });
    });
  });
}
