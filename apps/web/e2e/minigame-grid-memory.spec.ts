/**
 * Grid memory, played in the browser: the cells light up (together, or one after another), are
 * tapped back by mouse, keyboard or touch, and the staircase runs to its end. Every round is
 * computed here from the seed with the game's own generator.
 */
import { expect, type Page, test } from '@playwright/test';
import {
  BLANK_MS,
  FEEDBACK_MS,
  type GridRound,
  roundAt,
  SEQUENCE_ON_MS,
  SEQUENCE_STEP_MS,
  showMs,
} from '../src/features/minigames/grid-memory/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

/** A seed whose third round (the first of five cells) shows decoys in pattern mode. */
const SEED =
  Array.from({ length: 500 }, (_, i) => 3000 + i).find(
    (s) => roundAt(s, 2, 5, 'pattern').decoys.length > 0,
  ) ?? 3000;

/** Past the mark, a little into the next round (the ticker runs every 50 ms). */
const NEXT_MS = FEEDBACK_MS + 100;

const cell = (page: Page, i: number) => page.getByTestId(`grid-cell-${i}`);
const blankCell = (r: GridRound) =>
  Array.from({ length: r.side * r.side }, (_, i) => i).find(
    (c) => !r.targets.includes(c) && !r.decoys.includes(c),
  ) ?? 0;

/** Watch the `index`-th round go by, checking what lights up; returns it once taps are taken. */
async function watch(page: Page, mode: string, index: number, size: number) {
  const r = roundAt(SEED, index, size, mode);
  await expect(page.getByTestId('mg-status')).toHaveText(`Round ${index + 1} · ${size} cells`);
  await expect(page.getByTestId('grid-board')).toHaveAttribute('data-side', String(r.side));
  if (mode === 'sequence') {
    for (const c of r.targets) {
      await page.clock.runFor(SEQUENCE_ON_MS / 2);
      await expect(cell(page, c)).toHaveAttribute('data-look', 'lit');
      await expect(page.locator('[data-look="lit"]')).toHaveCount(1);
      await page.clock.runFor(SEQUENCE_STEP_MS - SEQUENCE_ON_MS / 2);
    }
    await page.clock.runFor(BLANK_MS - (SEQUENCE_STEP_MS - SEQUENCE_ON_MS));
  } else {
    await expect(page.locator('[data-look="lit"]')).toHaveCount(r.targets.length);
    for (const c of r.targets) await expect(cell(page, c)).toHaveAttribute('data-look', 'lit');
    await expect(page.locator('[data-look="decoy"]')).toHaveCount(r.decoys.length);
    await page.clock.runFor(showMs(r, mode));
    await expect(page.locator('[data-look="lit"]')).toHaveCount(0);
    await page.clock.runFor(BLANK_MS);
  }
  await expect(page.getByTestId('grid-board')).toHaveAttribute('data-phase', 'recall');
  return r;
}

async function expectMark(page: Page, outcome: 'right' | 'wrong', text: string) {
  const mark = page.getByTestId('grid-feedback').getByTestId('mg-mark');
  await expect(mark).toHaveAttribute('data-outcome', outcome);
  await expect(mark).toContainText(text);
}

test('pattern: decoys, a wrong cell, give up, and the staircase to its end', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'grid-memory', SEED, 'pattern');
  const mode = 'pattern';

  // 3 and 4 recalled, tapped in reverse order.
  for (const [i, size] of [3, 4].entries()) {
    const r = await watch(page, mode, i, size);
    for (const c of [...r.targets].reverse()) await cell(page, c).click();
    await expectMark(page, 'right', 'Recalled');
    await page.clock.runFor(NEXT_MS);
  }
  await expect(page.getByTestId('mg-score')).toHaveText('4');

  // The first 5 shows decoys: tapping one ends the round.
  let r = await watch(page, mode, 2, 5);
  expect(r.decoys.length).toBeGreaterThan(0);
  await cell(page, r.targets[0] as number).click();
  // A second tap on a marked cell does nothing.
  await cell(page, r.targets[0] as number).click();
  await expect(page.getByTestId('grid-prompt')).toHaveText('Tap the cells you saw · 1 of 5');
  await cell(page, r.decoys[0] as number).click();
  await expectMark(page, 'wrong', 'Tapped a decoy');
  await expect(cell(page, r.decoys[0] as number)).toHaveAttribute('data-look', 'wrong-decoy');
  await expect(cell(page, r.targets[1] as number)).toHaveAttribute('data-look', 'missed');
  await page.clock.runFor(NEXT_MS);

  // The second 5, recalled.
  r = await watch(page, mode, 3, 5);
  for (const c of r.targets) await cell(page, c).click();
  await expectMark(page, 'right', 'Recalled');
  await page.clock.runFor(NEXT_MS);

  // 6: a cell that was never lit, then giving up with the key.
  r = await watch(page, mode, 4, 6);
  await cell(page, blankCell(r)).click();
  await expectMark(page, 'wrong', 'Tapped a wrong cell');
  await expect(cell(page, blankCell(r))).toHaveAttribute('data-look', 'wrong');
  await page.clock.runFor(NEXT_MS);
  await watch(page, mode, 5, 6);
  await page.keyboard.press('g');
  await expectMark(page, 'wrong', 'Given up');
  await page.clock.runFor(NEXT_MS);

  await finished(page);
  await expect(resultScore(page)).toHaveText('5');
  await expect(page.getByTestId('mg-review-stats')).toContainText('Span5');
  await expect(page.getByTestId('grid-missed').getByRole('listitem')).toHaveCount(3);
  await expect(page.getByTestId('grid-advice')).toContainText('striped');
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'grid-memory', mode });
  expect(backend.minigames.runs[0]?.score).toBe(5);
});

/** Arrow presses from one cell to another on a grid of `side`. */
async function moveTo(page: Page, from: number, to: number, side: number) {
  const dy = Math.floor(to / side) - Math.floor(from / side);
  const dx = (to % side) - (from % side);
  for (let i = 0; i < Math.abs(dy); i++)
    await page.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp');
  for (let i = 0; i < Math.abs(dx); i++)
    await page.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
}

test('sequence: the keyboard, a tap out of order, give up', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'grid-memory', SEED, 'sequence');
  const mode = 'sequence';

  // Round 1 from the keyboard: the arrows show the focus, Space and Enter tap.
  let r = await watch(page, mode, 0, 3);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  let at = 0;
  for (const [k, c] of r.targets.entries()) {
    await moveTo(page, at, c, r.side);
    await expect(cell(page, c)).toBeFocused();
    await page.keyboard.press(k % 2 ? 'Enter' : 'Space');
    at = c;
  }
  await expectMark(page, 'right', 'Recalled');
  await page.clock.runFor(NEXT_MS);

  r = await watch(page, mode, 1, 4);
  for (const c of r.targets) await cell(page, c).click();
  await expectMark(page, 'right', 'Recalled');
  await page.clock.runFor(NEXT_MS);

  // 5: the second cell first is out of order.
  r = await watch(page, mode, 2, 5);
  expect(r.decoys).toEqual([]);
  await cell(page, r.targets[0] as number).click();
  await cell(page, r.targets[2] as number).click();
  await expectMark(page, 'wrong', 'Out of order');
  await page.clock.runFor(NEXT_MS);

  r = await watch(page, mode, 3, 5);
  for (const c of r.targets) await cell(page, c).click();
  await page.clock.runFor(NEXT_MS);

  r = await watch(page, mode, 4, 6);
  await cell(page, r.targets[5] as number).click();
  await expectMark(page, 'wrong', 'Out of order');
  await page.clock.runFor(NEXT_MS);
  r = await watch(page, mode, 5, 6);
  await cell(page, r.targets[0] as number).click();
  await page.getByTestId('grid-give-up').click();
  await expectMark(page, 'wrong', 'Given up after 1');
  await page.clock.runFor(NEXT_MS);

  await finished(page);
  await expect(resultScore(page)).toHaveText('5');
  await expect(page.getByTestId('grid-missed').getByRole('listitem')).toHaveCount(3);
  await expect(page.getByTestId('grid-advice')).toContainText('path');
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'grid-memory', mode });
  expect(backend.minigames.runs[0]?.score).toBe(5);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a pattern run by touch, to the largest grid, then stopped', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'grid-memory', SEED, 'pattern');
    for (let size = 3; size <= 9; size++) {
      const r = await watch(page, 'pattern', size - 3, size);
      for (const c of r.targets) await cell(page, c).tap();
      await expectMark(page, 'right', 'Recalled');
      await page.clock.runFor(NEXT_MS);
    }
    // The 6×6 grid still has cells of at least 44 px.
    await expect(page.getByTestId('grid-board')).toHaveAttribute('data-side', '6');
    for (const i of [0, 35]) {
      const box = await cell(page, i).boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    const give = await page.getByTestId('grid-give-up').boundingBox();
    expect(give?.height).toBeGreaterThanOrEqual(44);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText('9');
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
