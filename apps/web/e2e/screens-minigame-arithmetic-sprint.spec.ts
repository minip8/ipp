/**
 * Visual review screenshots for arithmetic sprint: the setup, the countdown, a choice question
 * with the mark of a wrong answer, a typed question with a refused answer, and the results.
 * Run with SCREENS=1 playwright test screens-minigame-arithmetic-sprint.
 */
import { expect, test } from '@playwright/test';
import {
  buildQuestions,
  type SprintQuestion,
} from '../src/features/minigames/arithmetic-sprint/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

for (const width of WIDTHS) {
  test.describe(`arithmetic sprint at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('choice: setup, countdown, a question, results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'arithmetic-sprint', 'choice-80');
      await page.goto(gamePath('arithmetic-sprint', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-arithmetic-sprint-setup', { fullPage: true });
      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-arithmetic-sprint-countdown');
      await page.clock.runFor(3000);
      const qs = buildQuestions('choice-80', SEED);
      for (let i = 0; i < 9; i++) {
        const q = qs[i] as SprintQuestion;
        const option = i % 4 === 1 ? (q.correct + 1) % 4 : q.correct;
        if (i % 5 === 3) await page.keyboard.press('s');
        else await page.keyboard.press(String(option + 1));
        await page.clock.runFor(4000);
      }
      await shoot(page, 'mg-arithmetic-sprint-choice');
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-arithmetic-sprint-results', { fullPage: true });
    });

    test('typed: a question with a refused answer', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'arithmetic-sprint', 'typed-50');
      await page.goto(gamePath('arithmetic-sprint', SEED));
      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      const qs = buildQuestions('typed-50', SEED);
      for (let i = 0; i < 3; i++) {
        await page.keyboard.type(i === 1 ? '12' : (qs[i] as SprintQuestion).drill.answerText);
        await page.keyboard.press('Enter');
        await page.clock.runFor(5000);
      }
      await page.keyboard.type('3/x');
      await page.keyboard.press('Enter');
      await shoot(page, 'mg-arithmetic-sprint-typed');
    });
  });
}
