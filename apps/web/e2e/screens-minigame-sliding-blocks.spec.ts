/**
 * Visual review screenshots for sliding blocks: the setup, the countdown, a puzzle as it
 * appears, a block picked up with its targets, a refused nudge, the mark, and the results. Run
 * with SCREENS=1 playwright test screens-minigame-sliding-blocks.
 */
import {
  type SlidingBlocksMove,
  slidingBlocksApply,
  slidingBlocksRange,
  slidingBlocksSolution,
} from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { blocksOf, destinations, runPuzzles } from '../src/features/minigames/sliding-blocks/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

async function move(page: Page, board: string, [letter, by]: SlidingBlocksMove) {
  await page.getByTestId(`sb-block-${letter}`).click();
  const cell = destinations(board, letter).find((d) => d.by === by)?.cell;
  await page.getByTestId(`sb-cell-${cell}`).click();
  return slidingBlocksApply(board, [letter, by]);
}

/**
 * Solve a puzzle along a shortest path, after four wasted moves when `waste`: two blocks of one
 * axis on different lines (never in each other's way), each slid a cell out and back in turn.
 */
async function solve(page: Page, start: string, optimum: number, waste = false) {
  const path = slidingBlocksSolution(start, optimum) as SlidingBlocksMove[];
  const moves: SlidingBlocksMove[] = [];
  if (waste) {
    const free = blocksOf(start)
      .filter((b) => b.letter !== 'A')
      .map((b) => ({ b, r: slidingBlocksRange(start, b.letter) as [number, number] }))
      .filter(({ r }) => r[0] < 0 || r[1] > 0);
    const pair = free.flatMap((x) =>
      free.filter((y) => y.b.vertical === x.b.vertical && y.b.line !== x.b.line).map((y) => [x, y]),
    )[0];
    if (pair) {
      if (pair[1]?.b.letter === path[0]?.[0]) pair.reverse();
      const [x, y] = pair as [(typeof free)[number], (typeof free)[number]];
      const step = (z: typeof x) => (z.r[1] > 0 ? 1 : -1);
      moves.push(
        [x.b.letter, step(x)],
        [y.b.letter, step(y)],
        [x.b.letter, -step(x)],
        [y.b.letter, -step(y)],
      );
    }
  }
  let board = start;
  for (const m of [...moves, ...path]) board = await move(page, board, m);
}

for (const width of WIDTHS) {
  test.describe(`sliding blocks at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    for (const mode of ['standard', 'expert'] as const) {
      test(`${mode}: setup, play and results`, async ({ page }) => {
        await page.clock.install();
        await setup(page, (b) => b.minigames.clear());
        const puzzles = runPuzzles(mode, SEED);
        await rememberMode(page, 'sliding-blocks', mode);
        await page.goto(gamePath('sliding-blocks', SEED));
        await page.getByTestId('mg-rules').waitFor();
        if (mode === 'standard') await shoot(page, 'mg-sliding-blocks-setup', { fullPage: true });
        await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
        await pauseClock(page);
        await page.getByRole('button', { name: 'Start' }).click();
        if (mode === 'standard') await shoot(page, 'mg-sliding-blocks-countdown');
        await page.clock.runFor(3000);
        await page.getByTestId('sb-board').waitFor();
        await shoot(page, `mg-sliding-blocks-${mode}-puzzle`);

        // Puzzle 1 picked up, then a refused nudge, then solved with four extra moves.
        const first = puzzles[0] as (typeof puzzles)[number];
        const path = slidingBlocksSolution(first.start, first.optimum) as SlidingBlocksMove[];
        const [letter] = path[0] as SlidingBlocksMove;
        await page.getByTestId(`sb-block-${letter}`).click();
        await page.clock.runFor(4000);
        await shoot(page, `mg-sliding-blocks-${mode}-picked`);
        const block = blocksOf(first.start).find((b) => b.letter === letter);
        await page.keyboard.press(block?.vertical ? 'ArrowLeft' : 'ArrowUp');
        await shoot(page, `mg-sliding-blocks-${mode}-refused`);
        await page.keyboard.press('Escape');
        await solve(page, first.start, first.optimum, true);
        await shoot(page, `mg-sliding-blocks-${mode}-mark`);
        await page.clock.runFor(1200);

        for (let i = 1; i < 8; i++) {
          const p = puzzles[i] as (typeof puzzles)[number];
          if (i === 3) await page.getByTestId('sb-skip').click();
          else await solve(page, p.start, p.optimum);
          await page.clock.runFor(1200);
        }
        await page.getByTestId('mg-results').waitFor();
        await page.clock.resume();
        await page.getByTestId('mg-save').getByText('Saved').waitFor();
        await shoot(page, `mg-sliding-blocks-${mode}-results`, { fullPage: true });
      });
    }
  });
}
