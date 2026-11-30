/**
 * Sliding blocks, played in the browser: each puzzle is computed here from the seed with the
 * game's own dealer, solved along a shortest path found by the contract's search, and played by
 * clicking a block and then a cell, by its letter and the arrow keys, by dragging, and by touch.
 * Wasted moves, a pick-up put down, a refused nudge, a skip and a clock run out on the way.
 */
import {
  type SlidingBlocksMove,
  slidingBlocksApply,
  slidingBlocksRange,
  slidingBlocksSolution,
} from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  blocksOf,
  destinations,
  type PuzzleSpec,
  runPuzzles,
} from '../src/features/minigames/sliding-blocks/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

/** One way of making a move on the board as it stands. */
type Play = (page: Page, board: string, move: SlidingBlocksMove) => Promise<void>;

const byClick =
  (touch: boolean): Play =>
  async (page, board, [letter, by]) => {
    const press = (id: string) =>
      touch ? page.getByTestId(id).tap() : page.getByTestId(id).click();
    await press(`sb-block-${letter}`);
    await expect(page.getByTestId(`sb-block-${letter}`)).toHaveAttribute('aria-pressed', 'true');
    const cell = destinations(board, letter).find((d) => d.by === by)?.cell;
    await press(`sb-cell-${cell}`);
  };

const byKeys: Play = async (page, board, [letter, by]) => {
  const block = blocksOf(board).find((b) => b.letter === letter);
  await page.keyboard.press(letter.toLowerCase());
  await expect(page.getByTestId(`sb-block-${letter}`)).toHaveAttribute('aria-pressed', 'true');
  const key = block?.vertical
    ? by < 0
      ? 'ArrowUp'
      : 'ArrowDown'
    : by < 0
      ? 'ArrowLeft'
      : 'ArrowRight';
  for (let k = 0; k < Math.abs(by); k++) await page.keyboard.press(key);
};

const byDrag: Play = async (page, board, [letter, by]) => {
  const block = blocksOf(board).find((b) => b.letter === letter);
  const box = await page.getByTestId(`sb-block-${letter}`).boundingBox();
  if (!block || !box) throw new Error(`no block ${letter}`);
  const cell = (block.vertical ? box.height : box.width) / block.length;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const to = block.vertical ? { x, y: y + by * cell } : { x: x + by * cell, y };
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
};

/** The puzzle on screen is the dealer's; returns it with a shortest solution. */
async function expectPuzzle(page: Page, puzzles: PuzzleSpec[], index: number) {
  const p = puzzles[index] as PuzzleSpec;
  await expect(page.getByTestId('mg-status')).toHaveText(`Puzzle ${index + 1} of 8`);
  await expect(page.getByTestId('sb-board')).toHaveAttribute('data-board', p.start);
  await expect(page.getByTestId('sb-moves')).toHaveText('0');
  await expect(page.getByTestId('sb-fewest')).toHaveText(String(p.optimum));
  return { ...p, path: slidingBlocksSolution(p.start, p.optimum) as SlidingBlocksMove[] };
}

/** Make the moves one by one, checking the board after each; returns where they lead. */
async function playMoves(page: Page, play: Play, start: string, moves: SlidingBlocksMove[]) {
  let board = start;
  for (const [i, m] of moves.entries()) {
    await play(page, board, m);
    board = slidingBlocksApply(board, m);
    // The last move ends the puzzle; the count stays at the moves made.
    await expect(page.getByTestId('sb-moves')).toHaveText(String(i + 1));
    await expect(page.getByTestId('sb-board')).toHaveAttribute('data-board', board);
  }
  return board;
}

async function expectMark(page: Page, text: string) {
  await expect(page.getByTestId('sb-feedback').getByTestId('mg-mark')).toHaveText(text);
  await page.clock.runFor(1200);
}

/**
 * Four moves that leave the board as it was: two blocks of one axis on different lines, each
 * slid a cell out and back in turn, the last not the block of the move that follows.
 */
function wander(board: string, next: string): SlidingBlocksMove[] {
  const free = blocksOf(board)
    .filter((b) => b.letter !== 'A')
    .map((b) => ({ b, r: slidingBlocksRange(board, b.letter) as [number, number] }))
    .filter(({ r }) => r[0] < 0 || r[1] > 0);
  const pair = free.flatMap((x) =>
    free.filter((y) => y.b.vertical === x.b.vertical && y.b.line !== x.b.line).map((y) => [x, y]),
  )[0];
  if (!pair) throw new Error('no two free blocks');
  if (pair[1]?.b.letter === next) pair.reverse();
  const [x, y] = pair as [(typeof free)[number], (typeof free)[number]];
  const step = (z: typeof x) => (z.r[1] > 0 ? 1 : -1);
  return [
    [x.b.letter, step(x)],
    [y.b.letter, step(y)],
    [x.b.letter, -step(x)],
    [y.b.letter, -step(y)],
  ];
}

test('standard: clicks, keys and drags, with wasted moves, a skip, a clock run out and a refusal', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const puzzles = runPuzzles('standard', SEED);
  await begin(page, 'sliding-blocks', SEED, 'standard');
  const click = byClick(false);
  let expected = 0;
  for (let i = 0; i < 8; i++) {
    const p = await expectPuzzle(page, puzzles, i);
    await page.clock.runFor(2000);
    if (i === 0) {
      // Pick a block up and put it down: no move.
      const [letter] = p.path[0] as SlidingBlocksMove;
      await page.getByTestId(`sb-block-${letter}`).click();
      await expect(page.getByTestId(`sb-block-${letter}`)).toHaveAttribute('aria-pressed', 'true');
      await page.getByTestId(`sb-block-${letter}`).click();
      await expect(page.getByTestId(`sb-block-${letter}`)).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByTestId('sb-moves')).toHaveText('0');
      await playMoves(page, click, p.start, p.path);
      await expectMark(page, `Solved in ${p.optimum}, the fewest`);
      expected += 3;
    } else if (i === 1) {
      const waste = wander(p.start, (p.path[0] as SlidingBlocksMove)[0]);
      await playMoves(page, click, p.start, [...waste, ...p.path]);
      await expectMark(page, `Solved in ${p.optimum + 4}, 4 more than the fewest`);
      expected += 1;
    } else if (i === 2) {
      await playMoves(page, click, p.start, p.path.slice(0, 1));
      await page.getByTestId('sb-skip').click();
      await expectMark(page, 'Skipped');
    } else if (i === 3) {
      await page.clock.runFor(58_000); // with the 2 s above, the whole minute
      await expectMark(page, 'Out of time');
    } else if (i === 4) {
      // The arrow keys refuse the wrong axis, and the move count stays.
      const block = blocksOf(p.start).find((b) => b.letter !== 'A') as ReturnType<
        typeof blocksOf
      >[number];
      await page.keyboard.press(block.letter.toLowerCase());
      await page.keyboard.press(block.vertical ? 'ArrowLeft' : 'ArrowUp');
      await expect(page.getByTestId('sb-note')).toHaveText(
        `${block.letter} slides ${block.vertical ? 'up and down' : 'left and right'}`,
      );
      await expect(page.getByTestId('sb-moves')).toHaveText('0');
      await page.keyboard.press('Escape');
      await playMoves(page, byKeys, p.start, p.path);
      await expectMark(page, `Solved in ${p.optimum}, the fewest`);
      expected += 3;
    } else {
      await playMoves(page, i === 5 ? byDrag : click, p.start, p.path);
      await expectMark(page, `Solved in ${p.optimum}, the fewest`);
      expected += 3;
    }
    if (i < 7) await expect(page.getByTestId('mg-score')).toHaveText(String(expected));
  }
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(expected));
  await expect(page.getByTestId('sb-puzzles').getByTestId('sb-puzzle')).toHaveCount(8);
  await expect(page.getByTestId('mg-review-stats')).toContainText('Fewest moves5');
  await expect(page.getByTestId('sb-solution').first()).toContainText('A →');
  await expect(page.getByTestId('mg-new-best')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'sliding-blocks', mode: 'standard' });
  expect(backend.minigames.runs[0]?.score).toBe(expected);
});

test('stop after a puzzle keeps it', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  const puzzles = runPuzzles('expert', SEED, 1);
  await begin(page, 'sliding-blocks', SEED, 'expert');
  const p = await expectPuzzle(page, puzzles, 0);
  await page.clock.runFor(1500);
  await playMoves(page, byClick(false), p.start, p.path);
  await expectMark(page, `Solved in ${p.optimum}, the fewest`);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('3');
  await expect(page.getByTestId('sb-puzzles').getByTestId('sb-puzzle')).toHaveCount(1);
  expect(backend.minigames.recorded).toHaveLength(1);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('expert by touch alone: a perfect run', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    const puzzles = runPuzzles('expert', SEED);
    await begin(page, 'sliding-blocks', SEED, 'expert');
    const tap = byClick(true);
    for (let i = 0; i < 8; i++) {
      const p = await expectPuzzle(page, puzzles, i);
      await page.clock.runFor(3000);
      await playMoves(page, tap, p.start, p.path);
      await expectMark(page, `Solved in ${p.optimum}, the fewest`);
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText('24');
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'sliding-blocks', mode: 'expert' });
    expect(backend.minigames.runs[0]?.score).toBe(24);
  });
});
