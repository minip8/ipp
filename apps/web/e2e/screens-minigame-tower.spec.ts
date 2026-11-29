/**
 * Visual review screenshots for tower planning: the setup, the countdown, a puzzle as it
 * appears, a disc lifted, a refused drop, the mark, and the results. Run with
 * SCREENS=1 playwright test screens-minigame-tower.
 */
import { TOWER_CAPACITY, type TowerMove } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { puzzleAt, shortestPath } from '../src/features/minigames/tower/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

const press = (page: Page, peg: number) => page.getByTestId(`tower-peg-${peg}`).click();

async function solve(page: Page, mode: string, index: number, waste = 0) {
  const p = puzzleAt(mode, SEED, index);
  const path = shortestPath(p.start, p.target, mode);
  const [m] = path as [TowerMove];
  const moves: TowerMove[] = [];
  for (let k = 0; k < waste; k++) moves.push(k % 2 === 0 ? m : [m[1], m[0]]);
  for (const [from, to] of [...moves, ...path]) {
    await press(page, from);
    await press(page, to);
  }
}

for (const width of WIDTHS) {
  test.describe(`tower planning at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    for (const mode of ['classic', 'tall'] as const) {
      test(`${mode}: setup, play and results`, async ({ page }) => {
        await page.clock.install();
        await setup(page, (b) => b.minigames.clear());
        await rememberMode(page, 'tower', mode);
        await page.goto(gamePath('tower', SEED));
        await page.getByTestId('mg-rules').waitFor();
        if (mode === 'classic') await shoot(page, 'mg-tower-setup', { fullPage: true });
        await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
        await pauseClock(page);
        await page.getByRole('button', { name: 'Start' }).click();
        if (mode === 'classic') await shoot(page, 'mg-tower-countdown');
        await page.clock.runFor(3000);
        await page.getByTestId('tower-peg-0').waitFor();
        await shoot(page, `mg-tower-${mode}-puzzle`);

        // Puzzle 1 solved with two extra moves; the mark.
        await solve(page, mode, 0, 2);
        await shoot(page, `mg-tower-${mode}-mark`);
        await page.clock.runFor(1200);

        // Puzzle 2: a disc lifted, then (if a peg is full) a refused drop.
        const p = puzzleAt(mode, SEED, 1);
        const caps = TOWER_CAPACITY[mode];
        const full = p.start.findIndex((d, i) => d.length === caps[i]);
        const from = p.start.findIndex((d, i) => i !== full && d.length > 0);
        await press(page, from);
        await page.clock.runFor(4000);
        await shoot(page, `mg-tower-${mode}-lifted`);
        if (full >= 0) {
          await press(page, full);
          await shoot(page, `mg-tower-${mode}-refused`);
        }
        await press(page, from);
        await solve(page, mode, 1);
        await page.clock.runFor(1200);
        for (let i = 2; i < 10; i++) {
          if (i === 4) await page.getByTestId('tower-skip').click();
          else await solve(page, mode, i, i === 6 ? 4 : 0);
          await page.clock.runFor(1200);
        }
        await page.getByTestId('mg-results').waitFor();
        await page.clock.resume();
        await page.getByTestId('mg-save').getByText('Saved').waitFor();
        await shoot(page, `mg-tower-${mode}-results`, { fullPage: true });
      });
    }
  });
}
