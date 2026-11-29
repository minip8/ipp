/**
 * Digit span, played in the browser: the digits are shown one a second, typed back from the
 * keyboard or the keypad, and the staircase runs to its end. Every sequence is computed here
 * from the seed with the game's own generator.
 */
import { digitSpanExpected } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { sequenceAt } from '../src/features/minigames/digit-span/logic';
import { setup } from './helpers';
import { begin, finished, pauseClock, resultScore } from './minigame-helpers';

const SEED = 2024;

/** Watch the `index`-th sequence go by, checking each digit as it shows. */
async function watch(page: Page, index: number, length: number) {
  const shown = sequenceAt(SEED, index, length);
  await expect(page.getByTestId('mg-status')).toHaveText(
    `Sequence ${index + 1} · ${length} digits`,
  );
  for (const d of shown) {
    await expect(page.getByTestId('span-digit')).toHaveText(d);
    await page.clock.runFor(1000);
  }
  await expect(page.getByTestId('span-typed')).toBeVisible();
  return shown;
}

for (const mode of ['forward', 'reverse', 'sorted']) {
  test(`${mode}: a run climbs the staircase and ends on two misses`, async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'digit-span', SEED, mode);
    // Recalled at 3 and 4; the first 5 missed, the second recalled; both 6s missed.
    const plan = [3, 4, 5, 5, 6, 6];
    const miss = new Set([2, 4, 5]);
    for (const [i, length] of plan.entries()) {
      const shown = await watch(page, i, length);
      const answer = digitSpanExpected(shown, mode);
      // Digits typed while the sequence showed were ignored: the field starts empty.
      await expect(page.getByTestId('span-typed')).toHaveText('·'.repeat(length));
      if (miss.has(i)) {
        await page.keyboard.type('91');
        await page.keyboard.press('Backspace');
        await expect(page.getByTestId('span-typed')).toHaveText('9');
      } else {
        await page.keyboard.type(answer);
        await expect(page.getByTestId('span-typed')).toHaveText(answer);
      }
      await page.keyboard.press('Enter');
      const feedback = page.getByTestId('span-feedback');
      await expect(feedback.getByTestId('mg-mark')).toHaveAttribute(
        'data-outcome',
        miss.has(i) ? 'wrong' : 'right',
      );
      await expect(feedback).toContainText(answer);
      await page.clock.runFor(1500);
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText('5');
    await expect(page.getByTestId('mg-new-best')).toBeVisible();
    await expect(page.getByTestId('span-trials').getByRole('listitem')).toHaveCount(6);
    await expect(page.getByTestId('mg-review-stats')).toContainText('Span5');
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'digit-span', mode });
    expect(backend.minigames.runs[0]?.score).toBe(5);
  });
}

test('the keypad answers too, and play again starts the next seed', async ({ page }) => {
  await page.clock.install();
  await setup(page, (b) => b.minigames.clear());
  await begin(page, 'digit-span', SEED);
  const pad = page.getByTestId('mg-keypad');
  const shown = await watch(page, 0, 3);
  for (const d of `${shown}7`) await pad.getByRole('button', { name: d, exact: true }).click();
  await pad.getByRole('button', { name: 'Delete the last digit' }).click();
  await pad.getByRole('button', { name: 'Enter' }).click();
  await expect(page.getByTestId('span-feedback').getByTestId('mg-mark')).toHaveAttribute(
    'data-outcome',
    'right',
  );
  await page.clock.runFor(1500);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('3');

  await pauseClock(page);
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.clock.runFor(3000);
  // The second run on the page uses the next seed.
  await expect(page.getByTestId('span-digit')).toHaveText(sequenceAt(SEED + 1, 0, 3)[0] ?? '');
});
