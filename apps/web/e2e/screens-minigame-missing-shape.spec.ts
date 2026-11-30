/**
 * Visual review screenshots for missing shape: the setup, a first grid, the pause after a wrong
 * answer, a later grid of each mode, and the results with the missed grids worked out. Run with
 * SCREENS=1 playwright test screens-minigame-missing-shape.
 */
import { MISSING_SHAPE_GAP_MS, type MissingShapeItem } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { CLOCK_STEP_MS, gridAt } from '../src/features/minigames/missing-shape/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;

/** Answer the next grid right or wrong after a few seconds; `pause` stays on the mark after. */
async function answer(page: Page, mode: string, items: MissingShapeItem[], right: boolean) {
  const g = gridAt(SEED, mode, items.length, new Set(items.map((it) => `${it.givens}:${it.cell}`)));
  await page.clock.runFor(3000);
  const given = right ? g.answer : (g.answer + 1) % g.side;
  await page.getByTestId(`ms-choice-${given}`).click();
  items.push({ givens: g.givens, cell: g.target, given, ms: 3000 });
}
const next = (page: Page) => page.clock.runFor(MISSING_SHAPE_GAP_MS + CLOCK_STEP_MS);

for (const width of WIDTHS) {
  test.describe(`missing shape at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    for (const mode of ['grid-4', 'grid-5'] as const)
      test(`${mode}: setup, play, the pause and results`, async ({ page }) => {
        await page.clock.install();
        await setup(page);
        await rememberMode(page, 'missing-shape', mode);
        await page.goto(gamePath('missing-shape', SEED));
        await page.getByTestId('mg-rules').waitFor();
        await shoot(page, `mg-missing-shape-${mode}-setup`, { fullPage: true });
        await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
        await pauseClock(page);
        await page.getByRole('button', { name: 'Start' }).click();
        await page.clock.runFor(3000);
        await shoot(page, `mg-missing-shape-${mode}-start`);
        const items: MissingShapeItem[] = [];
        await answer(page, mode, items, false);
        await shoot(page, `mg-missing-shape-${mode}-wrong`);
        await next(page);
        for (let i = 1; i < 13; i++) {
          await answer(page, mode, items, i % 5 !== 2);
          await next(page);
        }
        await shoot(page, `mg-missing-shape-${mode}-later`);
        await page.getByTestId('mg-stop').click();
        await page.getByTestId('mg-results').waitFor();
        await page.clock.resume();
        await page.getByTestId('mg-save').getByText('Saved').waitFor();
        await shoot(page, `mg-missing-shape-${mode}-results`, { fullPage: true });
      });
  });
}
