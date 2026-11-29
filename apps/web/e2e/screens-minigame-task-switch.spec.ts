/**
 * Visual review screenshots for task switching: the setup, a trial of each mode, the blank with
 * the mark, and the results. Run with SCREENS=1 playwright test screens-minigame-task-switch.
 */
import { expect, test } from '@playwright/test';
import {
  answerOf,
  type Side,
  type Trial,
  trialsFor,
} from '../src/features/minigames/task-switch/logic';
import { setup, shoot } from './helpers';
import { begin, gamePath, MODES_KEY } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;
const key = (s: Side) => (s === 'left' ? 'ArrowLeft' : 'ArrowRight');
const flip = (s: Side): Side => (s === 'left' ? 'right' : 'left');

for (const width of WIDTHS) {
  test.describe(`task switching at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, play and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await page.goto(gamePath('task-switch'));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-task-switch-setup', { fullPage: true });

      for (const mode of ['classic', 'dual']) {
        // The mode is remembered per browser; set it here, as `begin` only does so once a page.
        await page.evaluate(([k, v]) => localStorage.setItem(k, v), [
          MODES_KEY,
          JSON.stringify({ 'task-switch': mode }),
        ] as const);
        await begin(page, 'task-switch', SEED);
        const deck = trialsFor(mode, SEED);
        await shoot(page, `mg-task-switch-${mode}-trial`);
        for (let i = 0; i < 12; i++) {
          const t = deck[i] as Trial;
          await page.clock.runFor(500 + (t.sw ? 300 : 0));
          await page.keyboard.press(key(i % 4 === 3 ? flip(answerOf(t)) : answerOf(t)));
          if (i === 3) await shoot(page, `mg-task-switch-${mode}-blank`);
          await page.clock.runFor(250);
        }
        await page.getByTestId('mg-stop').click();
        await page.getByTestId('mg-results').waitFor();
        await page.clock.resume();
        await page.getByTestId('mg-save').getByText('Saved').waitFor();
        await expect(page.getByTestId('ts-advice')).toBeVisible();
        await shoot(page, `mg-task-switch-${mode}-results`, { fullPage: true });
      }
    });
  });
}
