/**
 * Visual review screenshots for balloon risk: the setup, a balloon being pumped, a big one, a
 * bank, a burst, a three-kinds balloon, and the results. Run with
 * SCREENS=1 playwright test screens-minigame-balloon.
 */
import { balloonRanges } from '@ipp/contracts';
import { expect, test } from '@playwright/test';
import { balloonKinds, burstPointAt } from '../src/features/minigames/balloon/logic';
import { setup, shoot } from './helpers';
import { begin, finished, gamePath } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

for (const width of WIDTHS) {
  test.describe(`balloon risk at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, play and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await page.goto(gamePath('balloon'));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-balloon-setup', { fullPage: true });

      await begin(page, 'balloon', SEED, 'classic');
      await shoot(page, 'mg-balloon-start');
      for (let i = 0; i < 20; i++) {
        const point = burstPointAt(SEED, i, 32);
        // Bank short of half, burst every fourth balloon.
        const burst = i % 4 === 3 || point <= 1;
        const pumps = burst ? point : Math.min(point - 1, 6 + (i % 5));
        for (let p = 0; p < pumps; p++) {
          await page.keyboard.press('Space');
          if (i === 0 && p === 3) await shoot(page, 'mg-balloon-pumping');
        }
        if (!burst) await page.keyboard.press('Enter');
        if (i === 0) await shoot(page, burst ? 'mg-balloon-burst' : 'mg-balloon-banked');
        if (i === 3) await shoot(page, 'mg-balloon-burst');
        await page.clock.runFor(1000);
      }
      await finished(page);
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-balloon-results', { fullPage: true });
    });

    test('three kinds: a balloon and the results of a short run', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await begin(page, 'balloon', SEED, 'colours');
      const kinds = balloonKinds('colours', SEED);
      for (let i = 0; i < 6; i++) {
        const n = balloonRanges('colours')[kinds[i] ?? 0] as number;
        const point = burstPointAt(SEED, i, n);
        const pumps = point > 1 ? point - 1 : 1;
        for (let p = 0; p < pumps; p++) await page.keyboard.press('Space');
        if (i === 0) await shoot(page, 'mg-balloon-kinds');
        if (point > 1) await page.keyboard.press('Enter');
        await page.clock.runFor(1000);
      }
      await page.getByTestId('mg-stop').click();
      await finished(page);
      await expect(page.getByTestId('balloon-advice')).toBeVisible();
      await shoot(page, 'mg-balloon-kinds-results', { fullPage: true });
    });
  });
}
