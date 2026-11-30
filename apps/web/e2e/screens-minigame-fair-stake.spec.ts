/**
 * Visual review screenshots for fair stake: the setup, the countdown, a bet with the mark of a
 * wrong answer, a bet with a refused answer, and the results.
 * Run with SCREENS=1 playwright test screens-minigame-fair-stake.
 */
import { expect, test } from '@playwright/test';
import { buildBets, type StakeBet } from '../src/features/minigames/fair-stake/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

for (const width of WIDTHS) {
  test.describe(`fair stake at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, countdown, a bet, results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'fair-stake', 'standard');
      await page.goto(gamePath('fair-stake', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-fair-stake-setup', { fullPage: true });
      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-fair-stake-countdown');
      await page.clock.runFor(3000);
      const bets = buildBets('standard', SEED);
      for (let i = 0; i < 9; i++) {
        const b = bets[i] as StakeBet;
        if (i % 4 === 3) await page.keyboard.press('Shift+Enter');
        else {
          await page.keyboard.type(i % 3 === 2 ? ((b.cents + 100) / 100).toFixed(2) : b.stake);
          await page.keyboard.press('Enter');
        }
        await page.clock.runFor(12_000);
      }
      await page.keyboard.type('1');
      await shoot(page, 'mg-fair-stake-bet');
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-fair-stake-results', { fullPage: true });
    });

    test('a bet with a refused answer', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'fair-stake', 'short');
      await page.goto(gamePath('fair-stake', SEED + 1));
      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      const bets = buildBets('short', SEED + 1);
      for (let i = 0; i < 2; i++) {
        await page.keyboard.type((bets[i] as StakeBet).stake);
        await page.keyboard.press('Enter');
        await page.clock.runFor(8000);
      }
      await page.keyboard.type('25%');
      await page.keyboard.press('Enter');
      await shoot(page, 'mg-fair-stake-refused');
    });
  });
}
