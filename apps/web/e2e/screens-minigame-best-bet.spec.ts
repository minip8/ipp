/**
 * Visual review screenshots for best bet: the setup, the run (the countdown, a fresh round, the
 * mark of the best choice and of a worse one with every EV shown) and the results, for both
 * modes. Run with SCREENS=1 playwright test screens-minigame-best-bet.
 */
import { bestBetRoundPoints } from '@ipp/contracts';
import { expect, test } from '@playwright/test';
import { bestOf, dealRun, recordOf, wagerLabel } from '../src/features/minigames/best-bet/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 2024;

for (const width of WIDTHS) {
  for (const mode of ['standard', 'four-wagers']) {
    test.describe(`best bet (${mode}) at ${width}px`, () => {
      test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

      test('setup, run and results', async ({ page }) => {
        const name = (what: string) => `mg-best-bet-${mode}-${what}`;
        await page.clock.install();
        await setup(page, (b) => b.minigames.clear());
        await rememberMode(page, 'best-bet', mode);
        await page.goto(gamePath('best-bet', SEED));
        await page.getByTestId('mg-rules').waitFor();
        await shoot(page, name('setup'), { fullPage: true });

        await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
        await pauseClock(page);
        await page.getByRole('button', { name: 'Start' }).click();
        await shoot(page, name('countdown'));
        await page.clock.runFor(3000);
        await shoot(page, name('round'));

        const deal = dealRun(SEED, mode);
        for (let i = 0; i < 6; i++) {
          const round = deal[i];
          if (!round) break;
          const best = bestOf(round);
          // Rounds 2, 3 and 5 a worse choice: a wager worth taking that is not the best, else any
          // other wager.
          const worthIt = round.findIndex(
            (_, k) => k !== best && bestBetRoundPoints(recordOf(round, k, 0)) > 0,
          );
          const other = worthIt >= 0 ? worthIt : best === 0 ? 1 : 0;
          const choice = [1, 2, 4].includes(i) ? other : best;
          await page.clock.runFor(4000);
          await page.keyboard.press(choice === 'pass' ? 'p' : wagerLabel(choice));
          if (i === 0) await shoot(page, name('right'));
          if (i === 1) await shoot(page, name('wrong'));
          await page.clock.runFor(2600);
        }
        await page.getByTestId('mg-stop').click();
        await page.getByTestId('mg-results').waitFor();
        await page.clock.resume();
        await page.getByTestId('mg-save').getByText('Saved').waitFor();
        await shoot(page, name('results'), { fullPage: true });
      });
    });
  }
}
