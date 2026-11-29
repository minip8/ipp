/**
 * Number sequences, played in the browser: the multiple-choice test with free movement (answers
 * chosen, changed and cleared, Finish with sequences left), and the typed test with its marks.
 * Every sequence and answer is computed here from the seed with the game's own deck.
 */
import { expect, type Page, test } from '@playwright/test';
import { deckOf, type Question } from '../src/features/minigames/sequences/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

async function expectShown(page: Page, q: Question) {
  const terms = page.getByTestId('seq-terms');
  await expect(terms.getByTestId('seq-term')).toHaveText(
    q.shown.filter((t) => t !== null).map((t) => (t.d === 1 ? String(t.n) : `${t.n}/${t.d}`)),
  );
  await expect(terms.getByTestId('seq-blank')).toHaveCount(1);
}
const rightIndex = (q: Question) => q.optionTexts?.indexOf(q.answerText) ?? -1;
const wrongIndex = (q: Question) => (rightIndex(q) + 1) % 5;
const wrongTyped = (q: Question) => String(q.answer.n + 3);

test('standard: choose, move, change and clear answers, then finish early', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'sequences', SEED, 'standard');
  const deck = deckOf('standard', SEED);
  const status = page.getByTestId('mg-status');
  // Right, wrong, right, right, wrong, right on the first six, from the keys.
  const wrong = new Set([1, 4]);
  for (let i = 0; i < 6; i++) {
    const q = deck[i] as Question;
    await expect(status).toHaveText(`Sequence ${i + 1} of 26 · ${i} answered`);
    await expectShown(page, q);
    await page.clock.runFor(2000);
    const k = wrong.has(i) ? wrongIndex(q) : rightIndex(q);
    await page.keyboard.press(String(k + 1));
    await expect(page.getByTestId(`seq-option-${k}`)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('ArrowRight');
  }
  // Nothing is marked during the test: no score on the screen.
  await expect(page.getByTestId('mg-score')).toHaveCount(0);
  // Back to the second by its number in the strip, and change it to the right one.
  const strip = page.getByTestId('seq-strip');
  await expect(strip.getByRole('button', { name: 'Sequence 2, answered' })).toBeVisible();
  await strip.getByRole('button', { name: 'Sequence 2, answered' }).click();
  await expectShown(page, deck[1] as Question);
  await page.getByTestId(`seq-option-${rightIndex(deck[1] as Question)}`).click();
  // Clear the fourth with the key.
  await page.getByTestId('seq-next').click();
  await page.getByTestId('seq-next').click();
  await expect(status).toHaveText('Sequence 4 of 26 · 6 answered');
  await page.keyboard.press('Backspace');
  await expect(status).toHaveText('Sequence 4 of 26 · 5 answered');
  await expect(strip.getByRole('button', { name: 'Sequence 4', exact: true })).toBeVisible();

  await page.getByTestId('seq-finish').click();
  await expect(page.getByTestId('seq-confirm')).toContainText('21 unanswered sequences score 0');
  await page.getByRole('button', { name: 'Keep going' }).click();
  await expect(page.getByTestId('seq-confirm')).toHaveCount(0);
  await page.keyboard.press('f');
  await page.getByTestId('seq-finish-confirm').click();

  await finished(page);
  // Right: 1, 2 (changed), 3, 6; wrong: 5.
  await expect(resultScore(page)).toHaveText('3');
  await expect(page.getByTestId('mg-review-stats')).toContainText('Right4');
  await expect(page.getByTestId('mg-review-stats')).toContainText('Unanswered21');
  await expect(page.getByTestId('seq-missed').getByRole('listitem')).toHaveCount(22);
  await expect(page.getByTestId('seq-missed')).toContainText((deck[4] as Question).rule);
  await expect(page.getByTestId('mg-new-best')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'sequences', mode: 'standard' });
  expect(backend.minigames.runs[0]?.score).toBe(3);
});

test('sprint: typed answers are marked as the next sequence comes up', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'sequences', SEED, 'sprint');
  const deck = deckOf('sprint', SEED);
  const input = page.getByTestId('seq-input');
  const mark = page.getByTestId('seq-last').getByTestId('mg-mark');
  await expect(input).toBeFocused();
  // Right, wrong, skipped, right.
  const plan = ['right', 'wrong', 'skip', 'right'] as const;
  for (const [i, step] of plan.entries()) {
    const q = deck[i] as Question;
    await expect(page.getByTestId('mg-status')).toHaveText(`Sequence ${i + 1} of 24`);
    await expectShown(page, q);
    await page.clock.runFor(3000);
    if (step === 'skip') await page.keyboard.press('s');
    else {
      await page.keyboard.type(step === 'right' ? q.answerText : wrongTyped(q));
      await page.keyboard.press('Enter');
    }
    await expect(mark).toHaveAttribute('data-outcome', step === 'skip' ? 'skipped' : step);
    await expect(mark).toContainText(q.answerText);
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
  }
  await expect(page.getByTestId('mg-score')).toHaveText('1');
  // An empty field is not an answer.
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('mg-status')).toHaveText('Sequence 5 of 24');
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('1');
  await expect(page.getByTestId('mg-review-stats')).toContainText('Skipped or left1');
  await expect(page.getByTestId('seq-missed').getByRole('listitem')).toHaveCount(2);
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'sequences', mode: 'sprint' });
  expect(backend.minigames.runs[0]?.score).toBe(1);
});

test.describe('on a phone, by touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('standard: tap the choices, the strip and Finish', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'sequences', SEED + 1, 'standard');
    const deck = deckOf('standard', SEED + 1);
    await page.getByTestId(`seq-option-${rightIndex(deck[0] as Question)}`).tap();
    await page.getByTestId('seq-next').tap();
    await page.getByTestId(`seq-option-${wrongIndex(deck[1] as Question)}`).tap();
    await page
      .getByTestId('seq-strip')
      .getByRole('button', { name: 'Sequence 3', exact: true })
      .tap();
    await page.getByTestId(`seq-option-${rightIndex(deck[2] as Question)}`).tap();
    await page.getByTestId('seq-prev').tap();
    await page.getByTestId('seq-clear').tap();
    await page.getByTestId('seq-finish').tap();
    await expect(page.getByTestId('seq-confirm')).toContainText('24 unanswered');
    await page.getByTestId('seq-finish-confirm').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText('2');
    expect(backend.minigames.runs[0]?.score).toBe(2);
  });

  test('sprint: type with the sign button, send and skip by tapping', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'sequences', SEED, 'sprint');
    const deck = deckOf('sprint', SEED);
    const input = page.getByTestId('seq-input');
    const sign = page.getByTestId('seq-sign');
    for (let i = 0; i < 3; i++) {
      const q = deck[i] as Question;
      await input.tap();
      await page.keyboard.type(String(Math.abs(q.answer.n)));
      // The sign button flips the sign and back.
      await sign.tap();
      await expect(input).toHaveValue(`-${Math.abs(q.answer.n)}`);
      if (q.answer.n >= 0) await sign.tap();
      await expect(input).toHaveValue(q.answerText);
      await page.getByTestId('seq-submit').tap();
      await expect(page.getByTestId('seq-last').getByTestId('mg-mark')).toHaveAttribute(
        'data-outcome',
        'right',
      );
    }
    await page.getByTestId('seq-skip').tap();
    await expect(page.getByTestId('seq-last').getByTestId('mg-mark')).toHaveAttribute(
      'data-outcome',
      'skipped',
    );
    await input.tap();
    await page.keyboard.type(wrongTyped(deck[4] as Question));
    await page.getByTestId('seq-submit').tap();
    await expect(page.getByTestId('mg-score')).toHaveText('2');
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText('2');
    expect(backend.minigames.runs[0]?.score).toBe(2);
  });
});
