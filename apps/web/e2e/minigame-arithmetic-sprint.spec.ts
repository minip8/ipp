/**
 * Arithmetic sprint, played in the browser: options picked with the keys, a click or a tap,
 * answers typed into the field, skips, the clock running out and Stop. Every question and its
 * options are computed here from the seed with the game's own generator.
 */
import { expect, type Page, test } from '@playwright/test';
import {
  buildQuestions,
  type SprintQuestion,
} from '../src/features/minigames/arithmetic-sprint/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

async function expectQuestion(page: Page, q: SprintQuestion, n: number, total: number) {
  await expect(page.getByTestId('mg-status')).toHaveText(`Question ${n} of ${total}`);
  await expect(page.getByTestId('sprint-question')).toHaveText(q.drill.text);
}

const wrongOption = (q: SprintQuestion) => (q.correct + 1) % 4;

test('80 in 8 minutes: keys and clicks, then the clock runs out', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'arithmetic-sprint', SEED, 'choice-80');
  const qs = buildQuestions('choice-80', SEED);
  // r = right, w = wrong, s = skip; keys for the first half, clicks for the rest.
  const plan = 'rrwrsrrwrrsr';
  let score = 0;
  for (const [i, what] of [...plan].entries()) {
    const q = qs[i] as SprintQuestion;
    await expectQuestion(page, q, i + 1, 80);
    for (const [k, opt] of q.options.entries())
      await expect(page.getByTestId(`sprint-option-${k + 1}`)).toContainText(opt.label);
    const option = what === 'r' ? q.correct : wrongOption(q);
    if (what === 's') {
      if (i < 6) await page.keyboard.press('s');
      else await page.getByTestId('sprint-skip').click();
    } else if (i < 6) await page.keyboard.press(String(option + 1));
    else await page.getByTestId(`sprint-option-${option + 1}`).click();
    score += what === 'r' ? 1 : what === 'w' ? -1 : 0;
    await expect(page.getByTestId('mg-score')).toHaveText(String(score));
    const mark = page.getByTestId('sprint-mark').getByTestId('mg-mark');
    await expect(mark).toHaveAttribute(
      'data-outcome',
      what === 'r' ? 'right' : what === 'w' ? 'wrong' : 'skipped',
    );
    if (what !== 'r') await expect(mark).toContainText(q.answerLabel);
    await page.clock.runFor(1500);
  }
  await expectQuestion(page, qs[plan.length] as SprintQuestion, plan.length + 1, 80);
  await page.clock.runFor(8 * 60_000);
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(score));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Right8');
  await expect(page.getByTestId('sprint-missed').getByRole('listitem')).toHaveCount(4);
  await expect(page.getByTestId('sprint-advice')).toContainText(`${score} of 80: candidates`);
  await expect(page.getByTestId('sprint-advice')).toContainText('The clock ran out with 68 of 80');
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'arithmetic-sprint',
    mode: 'choice-80',
    result: { endedBy: 'time', playedMs: 480_000 },
  });
  expect(backend.minigames.runs[0]?.score).toBe(score);
});

test('50 in 5 minutes, typed: answers, a refusal, skips, then Stop', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'arithmetic-sprint', SEED, 'typed-50');
  const qs = buildQuestions('typed-50', SEED);
  const field = page.getByTestId('sprint-answer');
  await expect(field).toBeFocused();

  // Not a number: refused, the text kept, nothing counted.
  const q0 = qs[0] as SprintQuestion;
  await expectQuestion(page, q0, 1, 50);
  await page.keyboard.type('abc');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('sprint-mark')).toContainText('Not a number');
  await expect(field).toHaveValue('abc');
  await expect(page.getByTestId('mg-status')).toHaveText('Question 1 of 50');
  await field.fill('');

  const plan = 'rrwsrrrw';
  let score = 0;
  for (const [i, what] of [...plan].entries()) {
    const q = qs[i] as SprintQuestion;
    await expectQuestion(page, q, i + 1, 50);
    if (what === 's') await page.keyboard.press('Shift+Enter');
    else {
      await page.keyboard.type(what === 'r' ? q.drill.answerText : '99999');
      await page.keyboard.press('Enter');
    }
    score += what === 'r' ? 1 : what === 'w' ? -1 : 0;
    await expect(page.getByTestId('mg-score')).toHaveText(String(score));
    await expect(field).toHaveValue('');
    await page.clock.runFor(2000);
  }
  // A tap on the Skip button passes and the field keeps focus.
  await page.getByTestId('sprint-skip').click();
  await expect(field).toBeFocused();
  await expectQuestion(page, qs[plan.length + 1] as SprintQuestion, plan.length + 2, 50);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(score));
  await expect(page.getByTestId('sprint-missed').getByRole('listitem')).toHaveCount(4);
  await expect(page.getByTestId('sprint-missed')).toContainText('you gave 99999');
  expect(backend.minigames.recorded[0]).toMatchObject({
    mode: 'typed-50',
    result: { endedBy: 'stop', playedMs: plan.length * 2000 },
  });
  expect(backend.minigames.runs[0]?.score).toBe(score);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('60 in 6 minutes by taps alone', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'arithmetic-sprint', SEED, 'choice-60');
    const qs = buildQuestions('choice-60', SEED);
    const plan = 'rwrsr';
    let score = 0;
    for (const [i, what] of [...plan].entries()) {
      const q = qs[i] as SprintQuestion;
      await expectQuestion(page, q, i + 1, 60);
      if (what === 's') await page.getByTestId('sprint-skip').tap();
      else
        await page
          .getByTestId(`sprint-option-${(what === 'r' ? q.correct : wrongOption(q)) + 1}`)
          .tap();
      score += what === 'r' ? 1 : what === 'w' ? -1 : 0;
      await expect(page.getByTestId('mg-score')).toHaveText(String(score));
      await page.clock.runFor(3000);
    }
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(score));
    await expect(page.getByTestId('mg-save')).toContainText('Saved');
    expect(backend.minigames.recorded[0]).toMatchObject({ mode: 'choice-60' });
  });
});
