/**
 * Visual review screenshots for Go or hold: the setup, the run (the countdown, a blank, a solid
 * and an outlined shape, the cue of a new rule, the mark of a false alarm) and the results. Run
 * with SCREENS=1 playwright test screens-minigame-go-or-hold.
 */
import { goOrHoldTiming } from '@ipp/contracts';
import { expect, test } from '@playwright/test';
import { goOrHoldItems, isTarget } from '../src/features/minigames/go-or-hold/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 2024;
const MODE = 'standard';

for (const width of WIDTHS) {
  test.describe(`go or hold at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'go-or-hold', MODE);
      await page.goto(gamePath('go-or-hold', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-go-or-hold-setup', { fullPage: true });

      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-go-or-hold-countdown');
      await page.clock.runFor(3000);
      await shoot(page, 'mg-go-or-hold-gap');

      const items = goOrHoldItems(SEED, MODE);
      const { windowMs } = goOrHoldTiming(MODE);
      const firstChange = items.findIndex((x) => x.ruleChange);
      const falseAlarm = items.findIndex((x) => !isTarget(x));
      const shot = new Set<string>();
      const once = async (name: string) => {
        if (shot.has(name)) return;
        shot.add(name);
        await shoot(page, name);
      };
      for (let i = 0; i < firstChange + 3; i++) {
        const item = items[i];
        if (!item) break;
        await page.clock.runFor(item.gapMs);
        if (item.ruleChange) await once('mg-go-or-hold-new-rule');
        else await once(item.fill === 1 ? 'mg-go-or-hold-outlined' : 'mg-go-or-hold-solid');
        if (isTarget(item) || i === falseAlarm) {
          await page.clock.runFor(350);
          await page.keyboard.press('Space');
        } else await page.clock.runFor(windowMs);
        if (i === falseAlarm) await once('mg-go-or-hold-mark');
      }
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-go-or-hold-results', { fullPage: true });
    });
  });
}
