/**
 * Visual review screenshots for Arrows: the setup, the run (the countdown, a fixation dot, a
 * solid and an outlined row with the mark of an answer) and the results. Run with
 * SCREENS=1 playwright test screens-minigame-flanker.
 */
import { FLANKER_OUTLINED, type FlankerDir } from '@ipp/contracts';
import { expect, test } from '@playwright/test';
import { flankerRows, rowAnswer } from '../src/features/minigames/flanker/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 2024;
const flip = (d: FlankerDir): FlankerDir => (d === 1 ? -1 : 1);

for (const width of WIDTHS) {
  test.describe(`arrows at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'flanker', 'rule');
      await page.goto(gamePath('flanker', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-flanker-setup', { fullPage: true });

      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-flanker-countdown');
      await page.clock.runFor(3000);
      await shoot(page, 'mg-flanker-fixation');

      const rows = flankerRows(SEED, 'rule');
      let shotSolid = false;
      let shotOutlined = false;
      for (let i = 0; i < 14; i++) {
        await page.clock.runFor(800);
        const row = rows[i];
        if (!row) break;
        const outlined = row.style === FLANKER_OUTLINED;
        if (!row.congruent && outlined && !shotOutlined) {
          await shoot(page, 'mg-flanker-outlined');
          shotOutlined = true;
        } else if (!row.congruent && !outlined && !shotSolid) {
          await shoot(page, 'mg-flanker-solid');
          shotSolid = true;
        }
        const dir = i % 4 === 3 ? flip(rowAnswer(row)) : rowAnswer(row);
        await page.keyboard.press(dir === 1 ? 'ArrowRight' : 'ArrowLeft');
        if (i === 3) await shoot(page, 'mg-flanker-mark');
      }
      // One row left to time out, then stop.
      await page.clock.runFor(3000);
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-flanker-results', { fullPage: true });
    });
  });
}
