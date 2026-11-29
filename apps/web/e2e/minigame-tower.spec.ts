/**
 * Tower planning, played in the browser: each puzzle is computed here from the seed with the
 * game's own generator, solved along a shortest path found by its own search, and played by
 * clicking (or tapping, or pressing 1-3 on) the pegs. Wasted moves, a put-back, a refused drop,
 * a skip and a clock run out on the way.
 */
import { TOWER_CAPACITY, type TowerArrangement, type TowerMove } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { puzzleAt, shortestPath } from '../src/features/minigames/tower/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

type Press = (peg: number) => Promise<void>;
const clicker =
  (page: Page): Press =>
  (peg) =>
    page.getByTestId(`tower-peg-${peg}`).click();
const tapper =
  (page: Page): Press =>
  (peg) =>
    page.getByTestId(`tower-peg-${peg}`).tap();
const keys =
  (page: Page): Press =>
  (peg) =>
    page.keyboard.press(String(peg + 1));

/** The puzzle on screen is the generator's; returns it with a shortest path. */
async function expectPuzzle(page: Page, mode: string, index: number) {
  const p = puzzleAt(mode, SEED, index);
  await expect(page.getByTestId('mg-status')).toHaveText(`Puzzle ${index + 1} of 10`);
  await expect(page.getByTestId('tower-target')).toHaveAttribute(
    'data-arrangement',
    p.target.join('|'),
  );
  for (const [i, discs] of p.start.entries())
    await expect(page.getByTestId(`tower-peg-${i}`)).toHaveAttribute('data-discs', discs);
  await expect(page.getByTestId('tower-moves')).toHaveText('0');
  return { ...p, path: shortestPath(p.start, p.target, mode) };
}

async function playMoves(page: Page, press: Press, moves: TowerMove[]) {
  for (const [i, [from, to]] of moves.entries()) {
    await press(from);
    await expect(page.getByTestId(`tower-peg-${from}`)).toHaveAttribute('aria-pressed', 'true');
    await press(to);
    // The last move ends the puzzle; the count stays at the moves made.
    await expect(page.getByTestId('tower-moves')).toHaveText(String(i + 1));
  }
}

async function expectMark(page: Page, text: string) {
  await expect(page.getByTestId('tower-feedback').getByTestId('mg-mark')).toHaveText(text);
  await page.clock.runFor(1200);
}

/** A peg that is full at `a` and another with a disc to drop on it, if there are. */
function fullDrop(a: TowerArrangement, mode: 'classic' | 'tall'): TowerMove | null {
  const caps = TOWER_CAPACITY[mode];
  const full = a.findIndex((p, i) => p.length === caps[i]);
  const from = a.findIndex((p, i) => i !== full && p.length > 0);
  return full >= 0 && from >= 0 ? [from, full] : null;
}

test('three discs: a run with wasted moves, a skip, a clock run out and a refused drop', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'tower', SEED, 'classic');
  const click = clicker(page);
  let refused = false;
  let expected = 0;
  for (let i = 0; i < 10; i++) {
    const p = await expectPuzzle(page, 'classic', i);
    await page.clock.runFor(2000);
    if (i === 0) {
      // Lift and put back: no move.
      const [from] = p.path[0] as TowerMove;
      await click(from);
      await click(from);
      await expect(page.getByTestId(`tower-peg-${from}`)).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByTestId('tower-moves')).toHaveText('0');
      await playMoves(page, click, p.path);
      await expectMark(page, `Solved in ${p.optimum}, the fewest`);
      expected += 3;
    } else if (i === 1) {
      const [m] = p.path as [TowerMove];
      await playMoves(page, click, [m, [m[1], m[0]], ...p.path]);
      await expectMark(page, `Solved in ${p.optimum + 2}, 2 more than the fewest`);
      expected += 2;
    } else if (i === 2) {
      await playMoves(page, click, p.path.slice(0, 1));
      await page.getByTestId('tower-skip').click();
      await expectMark(page, 'Skipped');
    } else if (i === 3) {
      await page.clock.runFor(58_000); // with the 2 s above, the whole minute
      await expectMark(page, 'Out of time');
    } else {
      const drop = refused ? null : fullDrop(p.start, 'classic');
      if (drop) {
        refused = true;
        await keys(page)(drop[0]);
        await keys(page)(drop[1]);
        await expect(page.getByTestId('tower-note')).toHaveText(`Peg ${drop[1] + 1} is full`);
        await expect(page.getByTestId('tower-moves')).toHaveText('0');
        await keys(page)(drop[0]);
      }
      await playMoves(page, keys(page), p.path);
      await expectMark(page, `Solved in ${p.optimum}, the fewest`);
      expected += 3;
    }
    if (i < 9) await expect(page.getByTestId('mg-score')).toHaveText(String(expected));
  }
  expect(refused).toBe(true);
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(expected));
  await expect(page.getByTestId('tower-puzzles').locator('tbody tr')).toHaveCount(10);
  await expect(page.getByTestId('mg-review-stats')).toContainText('Fewest moves7');
  await expect(page.getByTestId('mg-new-best')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'tower', mode: 'classic' });
  expect(backend.minigames.runs[0]?.score).toBe(expected);
});

test('stop after a puzzle keeps it', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'tower', SEED, 'tall');
  const p = await expectPuzzle(page, 'tall', 0);
  await page.clock.runFor(1500);
  await playMoves(page, clicker(page), p.path);
  await expectMark(page, `Solved in ${p.optimum}, the fewest`);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('3');
  await expect(page.getByTestId('tower-puzzles').locator('tbody tr')).toHaveCount(1);
  expect(backend.minigames.recorded).toHaveLength(1);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('four discs by touch alone: a perfect run', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'tower', SEED, 'tall');
    const tap = tapper(page);
    for (let i = 0; i < 10; i++) {
      const p = await expectPuzzle(page, 'tall', i);
      await page.clock.runFor(3000);
      await playMoves(page, tap, p.path);
      await expectMark(page, `Solved in ${p.optimum}, the fewest`);
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText('30');
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'tower', mode: 'tall' });
    expect(backend.minigames.runs[0]?.score).toBe(30);
  });
});
