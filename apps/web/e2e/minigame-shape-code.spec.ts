/**
 * Shape code, played in the browser: every item is computed here from the seed with the game's
 * own generator, and answered right, wrong or skipped from the keyboard or by taps; one run is
 * left to the clock.
 */
import {
  SHAPE_CODE_CLOCK_MS,
  SHAPE_CODE_COUNT,
  type ShapeCodeItem,
  type ShapeCodeMode,
  shapeCodeScore,
} from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { deckOf, type Question } from '../src/features/minigames/shape-code/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;
/** The time spent on each item before it is answered. */
const THINK_MS = 1500;

type Move = 'right' | 'wrong' | 'skip';

/** The item on screen is the generator's `index`-th. */
async function expectItem(page: Page, mode: ShapeCodeMode, q: Question, index: number) {
  const count = SHAPE_CODE_COUNT[mode];
  await expect(page.getByTestId('mg-status')).toHaveText(
    `Item ${index + 1} of ${count}${q.codes.length > 1 ? ` · ${q.codes.length} codes` : ''}`,
  );
  await expect(page.getByTestId('sc-input')).toHaveAttribute('data-row', q.input.join(''));
  await expect(page.getByTestId('sc-output')).toHaveAttribute('data-row', q.output.join(''));
  await expect(page.getByTestId('sc-hidden')).toHaveCount(1);
  await expect(page.getByTestId('sc-code')).toHaveText(q.codes.filter((_, i) => i !== q.hidden));
  for (const [k, o] of q.options.entries())
    await expect(page.getByTestId(`sc-option-${k}`)).toContainText(o);
}

const itemOf = (q: Question, move: Move, ms: number): ShapeCodeItem => ({
  input: q.input,
  codes: q.codes,
  hidden: q.hidden,
  output: q.output,
  options: q.options,
  given: move === 'skip' ? null : move === 'right' ? q.answer : (q.answer + 1) % 4,
  ms,
});

/** Play `plan` from the first item, by keys or taps; returns the items the run reports. */
async function playPlan(page: Page, mode: ShapeCodeMode, plan: Move[], how: 'key' | 'tap') {
  const deck = deckOf(mode, SEED);
  const items: ShapeCodeItem[] = [];
  for (const [i, move] of plan.entries()) {
    const q = deck[i] as Question;
    await expectItem(page, mode, q, i);
    await expect(page.getByTestId('mg-score')).toHaveText(String(shapeCodeScore({ items })));
    await page.clock.runFor(THINK_MS);
    const item = itemOf(q, move, THINK_MS);
    if (move === 'skip') {
      if (how === 'tap') await page.getByTestId('sc-skip').tap();
      else await page.keyboard.press('s');
    } else {
      const k = item.given ?? 0;
      if (how === 'tap') await page.getByTestId(`sc-option-${k}`).tap();
      else await page.keyboard.press(String(k + 1));
    }
    items.push(item);
    if (i < SHAPE_CODE_COUNT[mode] - 1) {
      const mark = page.getByTestId('mg-mark');
      await expect(mark).toHaveAttribute(
        'data-outcome',
        move === 'skip' ? 'skipped' : move === 'right' ? 'right' : 'wrong',
      );
      await expect(mark).toContainText(q.codes[q.hidden] as string);
    }
  }
  return items;
}

for (const mode of ['single', 'chained'] as const) {
  test(`${mode}: a whole run of right, wrong and skipped items by keys`, async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'shape-code', SEED, mode);
    const plan: Move[] = Array.from({ length: SHAPE_CODE_COUNT[mode] }, (_, i) =>
      i % 6 === 2 ? 'wrong' : i % 7 === 5 ? 'skip' : 'right',
    );
    const items = await playPlan(page, mode, plan, 'key');
    const score = shapeCodeScore({ items });
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(score));
    const right = plan.filter((m) => m === 'right').length;
    const wrong = plan.filter((m) => m === 'wrong').length;
    await expect(page.getByTestId('mg-review-stats')).toContainText(`Right${right}`);
    await expect(page.getByTestId('mg-review-stats')).toContainText(`Wrong${wrong}`);
    await expect(page.getByTestId('sc-missed-item')).toHaveCount(plan.length - right);
    await expect(page.getByTestId('sc-by-place')).toHaveCount(mode === 'chained' ? 1 : 0);
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'shape-code', mode });
    expect(backend.minigames.recorded[0]?.result).toEqual({ items, ended: 'finished' });
    expect(backend.minigames.runs[0]?.score).toBe(score);
  });
}

test('single: the clock runs out, the item on screen is kept as left', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'shape-code', SEED, 'single');
  const items = await playPlan(page, 'single', ['right', 'wrong', 'right'], 'key');
  const deck = deckOf('single', SEED);
  await expectItem(page, 'single', deck[3] as Question, 3);
  await page.clock.runFor(SHAPE_CODE_CLOCK_MS.single - 3 * THINK_MS + 200);
  await finished(page);
  await expect(resultScore(page)).toHaveText('1');
  await expect(page.getByTestId('sc-missed')).toContainText('left when the clock ran out');
  items.push(itemOf(deck[3] as Question, 'skip', SHAPE_CODE_CLOCK_MS.single - 3 * THINK_MS));
  expect(backend.minigames.recorded[0]?.result).toEqual({ items, ended: 'time' });
  expect(backend.minigames.runs[0]?.score).toBe(1);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('chained, by taps, then Stop', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'shape-code', SEED, 'chained');
    for (const k of [0, 1, 2, 3]) {
      const box = await page.getByTestId(`sc-option-${k}`).boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await expect(page.getByTestId('sc-output')).toBeInViewport();
    await expect(page.getByTestId('sc-skip')).toBeInViewport();
    const items = await playPlan(page, 'chained', ['right', 'skip', 'right', 'wrong'], 'tap');
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText('1');
    expect(backend.minigames.recorded[0]?.result).toEqual({ items, ended: 'stopped' });
    expect(backend.minigames.runs[0]?.score).toBe(1);
  });
});
