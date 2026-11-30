/**
 * Visual review screenshots for Rotation: the setup, a pair of each mode (with the mark of an
 * answer), the blank between pairs, and the results of a figure mode and of the cubes, with
 * their missed pairs drawn. Run with SCREENS=1 playwright test screens-minigame-rotation.
 */
import { expect, test } from '@playwright/test';
import { isSame, rotationPairs } from '../src/features/minigames/rotation/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 3131;

for (const width of WIDTHS) {
  test.describe(`rotation at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    for (const mode of ['quarter', 'free', 'cubes'] as const)
      test(`${mode}: setup, pairs and results`, async ({ page }) => {
        await page.clock.install();
        await setup(page, (b) => b.minigames.clear());
        await rememberMode(page, 'rotation', mode);
        await page.goto(gamePath('rotation', SEED));
        await page.getByTestId('mg-rules').waitFor();
        if (mode !== 'free') await shoot(page, `mg-rotation-${mode}-setup`, { fullPage: true });
        await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
        await pauseClock(page);
        await page.getByRole('button', { name: 'Start' }).click();
        if (mode === 'quarter') await shoot(page, 'mg-rotation-countdown');
        await page.clock.runFor(3000);
        const pairs = rotationPairs(SEED, mode);
        for (let i = 0; i < 14; i++) {
          const p = pairs[i];
          if (!p) break;
          await expect(page.getByTestId('rot-stage')).toHaveAttribute('data-pair', String(i));
          await page.clock.runFor(900);
          if (i === 0) await shoot(page, `mg-rotation-${mode}-pair`);
          const wrong = i % 4 === 1 || i === 6;
          const same = wrong ? !isSame(p) : isSame(p);
          await page.keyboard.press(same ? 'ArrowLeft' : 'ArrowRight');
          if (i === 1) await shoot(page, `mg-rotation-${mode}-blank`);
          await page.clock.runFor(300);
          if (i === 1) await shoot(page, `mg-rotation-${mode}-marked`);
        }
        await page.getByTestId('mg-stop').click();
        await page.getByTestId('mg-results').waitFor();
        await page.clock.resume();
        await page.getByTestId('mg-save').getByText('Saved').waitFor();
        await shoot(page, `mg-rotation-${mode}-results`, { fullPage: true });
      });
  });
}
