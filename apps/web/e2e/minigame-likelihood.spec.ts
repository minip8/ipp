/**
 * Likelihood ranking, played in the browser: each question's three events and their right order
 * are computed here from the seed with the game's own dealer, then ranked from the keyboard (or
 * by tapping on a phone), some right and some deliberately wrong, with a skip and a timeout.
 */
import { likelihoodQuestionMs } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  dealRun,
  LETTERS,
  rightOrderOf,
  type Triple,
} from '../src/features/minigames/likelihood/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;
type Plan = 'right' | 'wrong' | 'skip' | 'wait';
/** 15 questions: 9 right, 3 wrong, 2 skipped, 1 timed out: a score of 6. */
const PLAN: Plan[] = [
  'right',
  'wrong',
  'right',
  'skip',
  'right',
  'wait',
  'right',
  'wrong',
  'right',
  'right',
  'skip',
  'right',
  'wrong',
  'right',
  'right',
];
const SCORE = 6;

const card = (page: Page, i: number) => page.getByTestId(`lh-card-${LETTERS[i]}`);
/** The order to give: the right one, or the top two swapped. */
const orderFor = (t: Triple, plan: Plan) => {
  const [a = 0, b = 1, c = 2] = rightOrderOf(t);
  return plan === 'wrong' ? [b, a, c] : [a, b, c];
};

async function expectQuestion(page: Page, t: Triple, i: number) {
  await expect(page.getByTestId('mg-status')).toHaveText(`Question ${i + 1} of 15`);
  for (const [k, e] of t.entries()) await expect(card(page, k)).toContainText(e.text);
}

async function expectMark(page: Page, plan: Plan) {
  const outcome = plan === 'right' ? 'right' : plan === 'wrong' ? 'wrong' : 'skipped';
  await expect(page.getByTestId('lh-feedback').getByTestId('mg-mark')).toHaveAttribute(
    'data-outcome',
    outcome,
  );
}

test('standard: a run ranked from the keyboard, with wrong orders, a skip and a timeout', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'likelihood', SEED, 'standard');
  const deal = dealRun(SEED, 'standard');
  for (const [i, plan] of PLAN.entries()) {
    const t = deal[i] as Triple;
    await expectQuestion(page, t, i);
    if (plan === 'skip') await page.keyboard.press('s');
    else if (plan === 'wait') {
      await page.keyboard.press(LETTERS[0]?.toLowerCase() ?? 'a');
      await page.clock.runFor(likelihoodQuestionMs('standard') + 100);
      await expect(page.getByTestId('lh-feedback')).toContainText('Time up');
    } else {
      const order = orderFor(t, plan);
      if (i === 0) {
        // Ranking, undoing with Backspace and by the digit keys, then the real order.
        await page.keyboard.press(String((order[2] ?? 0) + 1));
        await expect(page.getByTestId('lh-submit')).toBeDisabled();
        await page.keyboard.press('Backspace');
      }
      await page.keyboard.press(LETTERS[order[0] ?? 0]?.toLowerCase() ?? 'a');
      await page.keyboard.press(LETTERS[order[1] ?? 0] ?? 'A');
      for (const [rank, k] of order.entries())
        await expect(card(page, k)).toHaveAttribute('data-rank', String(rank + 1));
      await page.keyboard.press('Enter');
    }
    await expectMark(page, plan);
    // The chances show on the cards while the mark is up.
    await expect(page.getByTestId(`lh-chance-A`)).toHaveText(/^\d+\.\d%$/);
    await page.clock.runFor(2100);
  }
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(SCORE));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Right9');
  await expect(page.getByTestId('lh-missed').locator(':scope > li')).toHaveCount(6);
  await expect(page.getByTestId('lh-anchors')).toContainText('16.7% (1/6)');
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'likelihood', mode: 'standard' });
  expect(backend.minigames.runs[0]?.score).toBe(SCORE);
});

test('Stop part-way records the questions answered', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'likelihood', SEED + 1, 'tight');
  const t = dealRun(SEED + 1, 'tight')[0] as Triple;
  const order = orderFor(t, 'right');
  // Tapping a ranked card takes its rank off and those after it.
  await card(page, order[0] ?? 0).click();
  await card(page, order[1] ?? 0).click();
  await card(page, order[0] ?? 0).click();
  await expect(card(page, order[1] ?? 0)).toHaveAttribute('data-rank', '');
  await card(page, order[0] ?? 0).click();
  await card(page, order[1] ?? 0).click();
  await page.getByTestId('lh-submit').click();
  await expectMark(page, 'right');
  await page.clock.runFor(2100);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('1');
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'likelihood', mode: 'tight' });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('tight: a run ranked by tapping the cards', async ({ page }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'likelihood', SEED, 'tight');
    const deal = dealRun(SEED, 'tight');
    for (const [i, plan] of PLAN.entries()) {
      const t = deal[i] as Triple;
      await expectQuestion(page, t, i);
      if (plan === 'skip') await page.getByTestId('lh-skip').tap();
      else if (plan === 'wait') await page.clock.runFor(likelihoodQuestionMs('tight') + 100);
      else {
        const order = orderFor(t, plan);
        await card(page, order[0] ?? 0).tap();
        await card(page, order[1] ?? 0).tap();
        await expect(card(page, order[2] ?? 0)).toHaveAttribute('data-rank', '3');
        await page.getByTestId('lh-submit').tap();
      }
      await expectMark(page, plan);
      await page.clock.runFor(2100);
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(SCORE));
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.runs[0]?.score).toBe(SCORE);
  });
});
