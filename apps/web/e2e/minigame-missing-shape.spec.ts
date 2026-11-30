/**
 * Missing shape, played in the browser: each grid is computed here from the seed with the game's
 * own generator (avoiding the grids before it, as the run does), answered right, wrong or skipped
 * from the keyboard or by taps, and the run ends by the clock or by Stop.
 */
import {
  MISSING_SHAPE_GAP_MS,
  MISSING_SHAPE_MODES,
  type MissingShapeItem,
  missingShape,
} from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  CLOCK_STEP_MS,
  type Grid,
  gridAt,
  shapeName,
} from '../src/features/minigames/missing-shape/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;
type Move = 'right' | 'wrong' | 'skip';

/** The run as the spec plays it: the grids so far, and what each was answered. */
class Run {
  items: MissingShapeItem[] = [];
  constructor(
    readonly seed: number,
    readonly mode: keyof typeof MISSING_SHAPE_MODES,
  ) {}
  next(): Grid {
    return gridAt(
      this.seed,
      this.mode,
      this.items.length,
      new Set(this.items.map((it) => `${it.givens}:${it.cell}`)),
    );
  }
  get score() {
    return this.items.length
      ? missingShape.score({ items: this.items, ended: 'stopped' }, this.mode)
      : 0;
  }
}

/** Answer the grid showing after `ms`, then wait out the pause to the next. */
async function play(page: Page, run: Run, move: Move, how: 'key' | 'tap' = 'key', ms = 1500) {
  const g = run.next();
  const index = run.items.length;
  await expect(page.getByTestId('mg-status')).toHaveText(`Grid ${index + 1}`);
  const stage = page.getByTestId('ms-stage');
  await expect(stage).toHaveAttribute('data-givens', g.givens);
  await expect(stage).toHaveAttribute('data-target', String(g.target));
  await expect(page.getByTestId('ms-marked')).toHaveText('?');
  await page.clock.runFor(ms);
  const given = move === 'skip' ? null : move === 'right' ? g.answer : (g.answer + 1) % g.side;
  if (given === null) {
    if (how === 'tap') await page.getByTestId('ms-skip').tap();
    else await page.keyboard.press('s');
  } else if (how === 'tap') await page.getByTestId(`ms-choice-${given}`).tap();
  else await page.keyboard.press(String(given + 1));
  run.items.push({ givens: g.givens, cell: g.target, given, ms });
  // The pause: the right shape in the marked cell, the mark beside Skip, keys ignored.
  const mark = page.getByTestId('mg-mark');
  await expect(mark).toHaveAttribute('data-outcome', move === 'skip' ? 'skipped' : move);
  if (move !== 'right')
    await expect(mark).toContainText(`it was the ${shapeName(g.answer).toLowerCase()}`);
  await expect(page.getByTestId('ms-marked')).toHaveAttribute('data-shape', String(g.answer));
  await expect(page.getByTestId(`ms-choice-${g.answer}`)).toBeDisabled();
  await page.keyboard.press('1');
  await expect(page.getByTestId('mg-score')).toHaveText(String(run.score));
  // The ticker sees the pause end on its next step.
  await page.clock.runFor(MISSING_SHAPE_GAP_MS + CLOCK_STEP_MS);
}

/**
 * The items the page recorded, against the spec's: the same grids and answers, each time at
 * least what the spec waited and no more than a ticker step over (a grid appears on a tick).
 */
function expectItems(recorded: unknown, items: MissingShapeItem[]) {
  const got = (recorded as { items: MissingShapeItem[] }).items;
  expect(got.map(({ ms: _, ...it }) => it)).toEqual(items.map(({ ms: _, ...it }) => it));
  for (const [i, it] of got.entries()) {
    const want = items[i]?.ms ?? 0;
    expect(it.ms).toBeGreaterThanOrEqual(want);
    expect(it.ms).toBeLessThanOrEqual(want + CLOCK_STEP_MS);
  }
}

test('4 × 4: right, wrong and skipped grids, then the clock runs out', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'missing-shape', SEED, 'grid-4');
  await expect(page.getByTestId('ms-choices').getByRole('button')).toHaveCount(4);
  const run = new Run(SEED, 'grid-4');
  // Past the direct grids into those needing a cell or two first.
  const plan: Move[] = Array.from({ length: 14 }, (_, i) =>
    i === 2 || i === 9 ? 'wrong' : i === 6 ? 'skip' : 'right',
  );
  for (const move of plan) await play(page, run, move);
  // At least this much of the clock is gone (each pause ran a ticker step long): the run is
  // still on until the rest has passed.
  const spent = run.items.reduce((s, it) => s + it.ms + MISSING_SHAPE_GAP_MS + CLOCK_STEP_MS, 0);
  await page.clock.runFor(MISSING_SHAPE_MODES['grid-4'].clockMs - spent - 4000);
  await expect(page.getByTestId('mg-play')).toBeVisible();
  await page.clock.runFor(6000);
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(run.score));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Right11');
  await expect(page.getByTestId('mg-review-stats')).toContainText('Wrong2');
  await expect(page.getByTestId('mg-review-stats')).toContainText('Skipped1');
  // Each missed grid is drawn with its deduction; the later ones show the cells found first.
  await expect(page.getByTestId('ms-review-item')).toHaveCount(3);
  await expect(page.getByTestId('ms-deduction').nth(2)).toContainText('must be the');
  await expect(page.getByTestId('ms-levels')).toContainText('Direct3 of 4');
  expect(backend.minigames.recorded).toHaveLength(1);
  const recorded = backend.minigames.recorded[0];
  expect(recorded).toMatchObject({ game: 'missing-shape', mode: 'grid-4' });
  expect(recorded?.result).toMatchObject({ ended: 'time' });
  expectItems(recorded?.result, run.items);
  expect(backend.minigames.runs[0]?.score).toBe(run.score);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('5 × 5 by taps, then Stop', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'missing-shape', SEED + 1, 'grid-5');
    await expect(page.getByTestId('ms-choices').getByRole('button')).toHaveCount(5);
    const run = new Run(SEED + 1, 'grid-5');
    const plan: Move[] = ['right', 'right', 'wrong', 'right', 'skip', 'right'];
    for (const move of plan) {
      const box = await page.getByTestId('ms-choice-4').boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      await expect(page.getByTestId('ms-skip')).toBeInViewport();
      await play(page, run, move, 'tap', 4000);
    }
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText('3');
    await expect(page.getByTestId('ms-review-item')).toHaveCount(2);
    const result = backend.minigames.recorded[0]?.result;
    expect(result).toMatchObject({ ended: 'stopped' });
    expectItems(result, run.items);
    expect(backend.minigames.runs[0]?.score).toBe(3);
  });
});
