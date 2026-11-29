/**
 * Visual review screenshots for grid memory: the setup, a pattern with decoys, recall part-way,
 * the mark of a miss, a sequence's lit cell on the largest grid, and the results. Run with
 * SCREENS=1 playwright test screens-minigame-grid-memory.
 */
import { expect, type Page, test } from '@playwright/test';
import {
  BLANK_MS,
  FEEDBACK_MS,
  roundAt,
  SEQUENCE_ON_MS,
  showMs,
} from '../src/features/minigames/grid-memory/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED =
  Array.from({ length: 500 }, (_, i) => 3000 + i).find(
    (s) => roundAt(s, 2, 5, 'pattern').decoys.length > 0,
  ) ?? 3000;
const NEXT_MS = FEEDBACK_MS + 100;
const cell = (page: Page, i: number) => page.getByTestId(`grid-cell-${i}`);

async function start(page: Page, mode: string) {
  await rememberMode(page, 'grid-memory', mode);
  await page.goto(gamePath('grid-memory', SEED));
  await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
  await pauseClock(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(3000);
}

/** Play the `index`-th round perfectly, from its start to the next round's. */
async function perfect(page: Page, mode: string, index: number, size: number) {
  const r = roundAt(SEED, index, size, mode);
  await page.clock.runFor(showMs(r, mode) + BLANK_MS + 100);
  for (const c of r.targets) await cell(page, c).click();
  await page.clock.runFor(NEXT_MS);
}

for (const width of WIDTHS) {
  test.describe(`grid memory at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('pattern: setup, decoys, recall, a miss, results', async ({ page }) => {
      await page.clock.install();
      await setup(page);
      await rememberMode(page, 'grid-memory', 'pattern');
      await page.goto(gamePath('grid-memory'));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-grid-memory-setup', { fullPage: true });

      await start(page, 'pattern');
      await perfect(page, 'pattern', 0, 3);
      await perfect(page, 'pattern', 1, 4);
      const r = roundAt(SEED, 2, 5, 'pattern');
      await expect(page.locator('[data-look="decoy"]')).toHaveCount(r.decoys.length);
      await shoot(page, 'mg-grid-memory-decoys');
      await page.clock.runFor(showMs(r, 'pattern') + BLANK_MS);
      await cell(page, r.targets[0] as number).click();
      await cell(page, r.targets[1] as number).click();
      await page.keyboard.press('ArrowRight');
      await shoot(page, 'mg-grid-memory-recall');
      await cell(page, r.decoys[0] as number).click();
      await shoot(page, 'mg-grid-memory-miss');
      await page.clock.runFor(NEXT_MS);
      const r2 = roundAt(SEED, 3, 5, 'pattern');
      await page.clock.runFor(showMs(r2, 'pattern') + BLANK_MS);
      await page.getByTestId('grid-give-up').click();
      await page.clock.runFor(NEXT_MS);
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-grid-memory-results', { fullPage: true });
    });

    test('sequence on the largest grid, and its results', async ({ page }) => {
      await page.clock.install();
      await setup(page);
      await start(page, 'sequence');
      for (let size = 3; size <= 9; size++) await perfect(page, 'sequence', size - 3, size);
      await page.clock.runFor(SEQUENCE_ON_MS / 2);
      await shoot(page, 'mg-grid-memory-sequence');
      const r = roundAt(SEED, 7, 10, 'sequence');
      await page.clock.runFor(showMs(r, 'sequence') + BLANK_MS);
      await cell(page, r.targets[0] as number).click();
      await cell(page, r.targets[1] as number).click();
      await cell(page, r.targets[3] as number).click();
      await shoot(page, 'mg-grid-memory-sequence-miss');
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-grid-memory-sequence-results', { fullPage: true });
    });
  });
}
