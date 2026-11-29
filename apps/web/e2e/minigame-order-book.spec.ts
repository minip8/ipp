/**
 * Order book, played in the browser: every puzzle is generated here from the seed with the
 * game's own `puzzleAt`, its answer found with the contract's search, and tapped out on the
 * cards (or typed with the keys). Wrong submissions, a wrong "No arbitrage", a skip, the clock
 * running out and the touch-only phone layout are each played once.
 */
import { orderBookFindArbitrage } from '@ipp/contracts';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { puzzleAt } from '../src/features/minigames/order-book/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 2024;

const answerOf = (index: number, mode: string) => {
  const puzzle = puzzleAt(SEED, index, mode);
  return { puzzle, found: orderBookFindArbitrage(puzzle.instruments) };
};

const mark = (page: Page) => page.getByTestId('ob-mark').getByTestId('mg-mark');

/** Tap or click out a position on the cards. */
async function trade(page: Page, position: readonly number[], touch = false) {
  for (const [i, q] of position.entries())
    for (let n = 0; n < Math.abs(q); n++) {
      const button: Locator = page.getByTestId(q > 0 ? `ob-buy-${i}` : `ob-sell-${i}`);
      if (touch) await button.tap();
      else await button.click();
    }
}

/** Type a position with the keys: a card's number, then B or S. */
async function typePosition(page: Page, position: readonly number[]) {
  for (const [i, q] of position.entries()) {
    if (q === 0) continue;
    await page.keyboard.press(String(i + 1));
    for (let n = 0; n < Math.abs(q); n++) await page.keyboard.press(q > 0 ? 'b' : 's');
  }
}

/** The mark of a right answer, then on to the next puzzle. */
async function right(page: Page, text: string | RegExp) {
  await expect(mark(page)).toHaveAttribute('data-outcome', 'right');
  await expect(mark(page)).toContainText(text);
  await page.clock.runFor(1000);
}

test('standard: wrong submits, a wrong call, a skip and right answers, then Stop', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'order-book', SEED, 'standard');
  await expect(page.getByTestId('mg-clock')).toHaveText('8:00');
  let solved = 0;

  // Puzzle 1: a wrong submit first (5 s off the clock), then the answer.
  {
    const { found, puzzle } = answerOf(0, 'standard');
    await expect(page.getByTestId('mg-status')).toHaveText('Puzzle 1 of 20');
    await expect(page.getByTestId('ob-cards').getByRole('listitem')).toHaveCount(
      puzzle.instruments.length,
    );
    await page.getByTestId('ob-sell-0').click();
    await expect(page.getByTestId('ob-qty-0')).toHaveText('-1');
    await expect(page.getByTestId('ob-net-A')).toContainText('-1');
    await page.getByTestId('ob-submit').click();
    await expect(mark(page)).toHaveAttribute('data-outcome', 'wrong');
    await expect(mark(page)).toContainText('You are still short 1 A');
    await expect(page.getByTestId('mg-clock')).toHaveText('7:55');
    await page.getByTestId('ob-clear').click();
    await expect(page.getByTestId('ob-qty-0')).toHaveText('0');
    if (found) {
      await trade(page, found.position);
      await expect(page.getByTestId('ob-cash')).toHaveText(`+${found.cash}`);
      await page.getByTestId('ob-submit').click();
      await right(page, `Solved: +${found.cash}`);
    } else {
      await page.getByTestId('ob-none').click();
      await right(page, 'Right: nothing to do');
    }
    solved++;
  }

  // Puzzle 2, from the keyboard: a wrong "No arbitrage" when there is one, then the answer.
  {
    const { found } = answerOf(1, 'standard');
    await expect(page.getByTestId('mg-status')).toHaveText('Puzzle 2 of 20');
    if (found) {
      await page.keyboard.press('n');
      await expect(mark(page)).toHaveAttribute('data-outcome', 'wrong');
      await expect(mark(page)).toContainText('There is an arbitrage here');
      await expect(page.getByTestId('mg-clock')).toHaveText(/^7:(49|50)$/);
      await typePosition(page, found.position);
      await page.keyboard.press('Enter');
      await right(page, `Solved: +${found.cash}`);
    } else {
      await page.keyboard.press('n');
      await right(page, 'Right: nothing to do');
    }
    solved++;
  }

  // Puzzle 3: skipped.
  await expect(page.getByTestId('mg-status')).toHaveText('Puzzle 3 of 20');
  await page.getByTestId('ob-skip').click();
  await expect(mark(page)).toHaveAttribute('data-outcome', 'skipped');
  await page.clock.runFor(1000);

  // Puzzles 4 to 6: right, by clicks.
  for (const i of [3, 4, 5]) {
    const { found } = answerOf(i, 'standard');
    await expect(page.getByTestId('mg-status')).toHaveText(`Puzzle ${i + 1} of 20`);
    if (found) {
      await trade(page, found.position);
      await page.getByTestId('ob-submit').click();
      await right(page, `Solved: +${found.cash}`);
    } else {
      await page.getByTestId('ob-none').click();
      await right(page, 'Right: nothing to do');
    }
    solved++;
    await expect(page.getByTestId('mg-score')).toHaveText(String(solved));
  }

  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(solved));
  await expect(page.getByTestId('mg-review-stats')).toContainText(`Correct${solved}`);
  // Puzzle 3 (skipped) and puzzle 7 (unfinished) are listed with their answers.
  const items = page.getByTestId('ob-review-items');
  await expect(items).toContainText('Puzzle 3');
  await expect(items).toContainText('Puzzle 7');
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'order-book', mode: 'standard' });
  expect(backend.minigames.runs[0]?.score).toBe(solved);
});

test('the clock running out ends the run mid-puzzle', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'order-book', SEED, 'sprint');
  await expect(page.getByTestId('mg-clock')).toHaveText('3:00');
  const { found } = answerOf(0, 'sprint');
  if (found) {
    await trade(page, found.position);
    await page.keyboard.press('Enter');
  } else await page.keyboard.press('n');
  await expect(mark(page)).toHaveAttribute('data-outcome', 'right');
  await page.clock.runFor(181_000);
  await finished(page);
  await expect(resultScore(page)).toHaveText('1');
  await expect(page.getByTestId('ob-review-items')).toContainText('Unfinished');
  expect(backend.minigames.recorded).toHaveLength(1);
});

test.describe('on a phone, touch only', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('sprint: every puzzle answered, one losing submit on the way', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'order-book', SEED, 'sprint');
    let lost = false;
    for (let i = 0; i < 12; i++) {
      const { found } = answerOf(i, 'sprint');
      await expect(page.getByTestId('mg-status')).toHaveText(`Puzzle ${i + 1} of 12`);
      // The panel with the position stays on screen while trading.
      await expect(page.getByTestId('ob-panel')).toBeInViewport();
      if (found && !lost) {
        // The arbitrage backwards: flat, and losing.
        await trade(
          page,
          found.position.map((q) => -q),
          true,
        );
        await page.getByTestId('ob-submit').tap();
        await expect(mark(page)).toHaveAttribute('data-outcome', 'wrong');
        await expect(mark(page)).toContainText('Flat, but that loses');
        // Take every unit back one by one.
        for (const [k, q] of found.position.entries())
          for (let n = 0; n < Math.abs(q); n++) await page.getByTestId(`ob-back-${k}`).tap();
        await expect(page.getByTestId('ob-cash')).toHaveText('0');
        lost = true;
      }
      if (found) {
        await trade(page, found.position, true);
        await expect(page.getByTestId('ob-panel')).toBeInViewport();
        await page.getByTestId('ob-submit').tap();
        await right(page, `Solved: +${found.cash}`);
      } else {
        await page.getByTestId('ob-none').tap();
        await right(page, 'Right: nothing to do');
      }
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText('12');
    await expect(page.getByTestId('ob-advice')).toContainText('wrong way');
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.runs[0]?.score).toBe(12);
  });
});
