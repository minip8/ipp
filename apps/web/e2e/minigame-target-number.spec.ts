/**
 * Target number, played in the browser: each puzzle is solved by tapping out (or typing) the
 * solver's own solution, computed here from the seed with the game's generator; one ends on a
 * wrong last tile and is undone, one is skipped, one runs out of time, and the run is stopped.
 */
import { expect, type Page, test } from '@playwright/test';
import { deckFor, solutionFor, tapsFor } from '../src/features/minigames/target-number/logic';
import { simplest, solve } from '../src/features/minigames/target-number/solver';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;
const KEY = { '+': '+', '-': '-', '*': '*', '/': '/' } as const;
const LABEL = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide' } as const;

function taps(mode: string, index: number) {
  const p = deckFor(mode, SEED)[index];
  if (!p) throw new Error('no puzzle');
  const best = simplest(solve(p.numbers, p.target).solutions);
  if (!best) throw new Error('unsolvable');
  return { puzzle: p, taps: tapsFor(p.numbers, best) };
}

async function showsPuzzle(page: Page, mode: string, index: number) {
  const p = deckFor(mode, SEED)[index];
  await expect(page.getByTestId('mg-status')).toHaveText(`Puzzle ${index + 1} of 10`);
  await expect(page.getByTestId('tn-target')).toHaveText(String(p?.target));
  for (const [i, n] of (p?.numbers ?? []).entries())
    await expect(page.getByTestId(`tn-tile-${i}`)).toHaveAttribute('data-value', String(n));
}

async function expectMark(page: Page, outcome: string) {
  await expect(page.getByTestId('tn-feedback').getByTestId('mg-mark')).toHaveAttribute(
    'data-outcome',
    outcome,
  );
}

for (const mode of ['twenty-four', 'mixed']) {
  test(`${mode}: solve by keys and by taps, a wrong tile undone, a skip, a timeout, then Stop`, async ({
    page,
  }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'target-number', SEED, mode);

    // 1: typed from the keyboard at once (3 points).
    await showsPuzzle(page, mode, 0);
    for (const t of taps(mode, 0).taps)
      await page.keyboard.type(`${t.a + 1}${KEY[t.op]}${t.b + 1}`);
    await expectMark(page, 'right');
    await expect(page.getByTestId('mg-score')).toHaveText('3');
    await page.clock.runFor(1300);

    // 2: a wrong last tile first (all added up), undone, then tapped out after 21 s (2 points).
    await showsPuzzle(page, mode, 1);
    const { puzzle, taps: second } = taps(mode, 1);
    const sum = puzzle.numbers.reduce((x, y) => x + y);
    const wrongOp = sum === puzzle.target ? 'multiply' : 'add';
    for (let i = 0; i < 3; i++) {
      await page.getByTestId('tn-tile-0').click();
      await page.getByTestId(`tn-op-${wrongOp}`).click();
      await page.getByTestId('tn-tile-1').click();
    }
    await expect(page.getByTestId('tn-notice')).toContainText(`not ${puzzle.target}`);
    await expect(page.getByTestId('tn-tile-1')).toHaveCount(0);
    await page.getByTestId('tn-undo').click();
    await page.keyboard.press('Backspace');
    await expect(page.getByTestId('tn-tile-3')).toHaveCount(0);
    await page.getByTestId('tn-reset').click();
    await expect(page.getByTestId('tn-tile-3')).toHaveAttribute(
      'data-value',
      String(puzzle.numbers[3]),
    );
    await page.clock.runFor(21_000);
    for (const t of second) {
      await page.getByTestId(`tn-tile-${t.a}`).click();
      await page.getByTestId(`tn-op-${LABEL[t.op]}`).click();
      await page.getByTestId(`tn-tile-${t.b}`).click();
    }
    await expectMark(page, 'right');
    await expect(page.getByTestId('mg-score')).toHaveText('5');
    await page.clock.runFor(1300);

    // 3: Skip appears at 15 s.
    await showsPuzzle(page, mode, 2);
    await expect(page.getByTestId('tn-skip')).toBeHidden();
    await page.clock.runFor(15_100);
    await expect(page.getByTestId('tn-skip')).toBeVisible();
    await page.keyboard.type('s');
    await expectMark(page, 'skipped');
    const third = deckFor(mode, SEED)[2];
    await expect(page.getByTestId('tn-solution')).toHaveText(
      solutionFor(third?.numbers ?? [], third?.target ?? 0).text ?? '',
    );
    await page.clock.runFor(1300);

    // 4: the clock runs out, and a solution is written out.
    await showsPuzzle(page, mode, 3);
    await page.clock.runFor(60_100);
    await expectMark(page, 'wrong');
    const fourth = deckFor(mode, SEED)[3];
    await expect(page.getByTestId('tn-solution')).toHaveText(
      solutionFor(fourth?.numbers ?? [], fourth?.target ?? 0).text ?? '',
    );
    await page.clock.runFor(1300);

    // 5: stopped.
    await showsPuzzle(page, mode, 4);
    await page.getByTestId('mg-stop').click();
    await finished(page);
    await expect(resultScore(page)).toHaveText('5');
    await expect(page.getByTestId('mg-review-stats')).toContainText('Solved2 of 5');
    await expect(page.getByTestId('tn-missed').getByRole('listitem')).toHaveCount(3);
    await expect(page.getByTestId('tn-solved').getByRole('listitem')).toHaveCount(2);
    await expect(page.getByTestId('tn-missed')).toContainText(
      solutionFor(fourth?.numbers ?? [], fourth?.target ?? 0).text ?? '',
    );
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'target-number', mode });
    expect(backend.minigames.runs[0]?.score).toBe(5);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('taps out a solution, then Stop', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'target-number', SEED);
    await showsPuzzle(page, 'twenty-four', 0);
    for (const t of taps('twenty-four', 0).taps) {
      await page.getByTestId(`tn-tile-${t.a}`).tap();
      await page.getByTestId(`tn-op-${LABEL[t.op]}`).tap();
      await page.getByTestId(`tn-tile-${t.b}`).tap();
    }
    await expectMark(page, 'right');
    await page.clock.runFor(1300);
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText('3');
    expect(backend.minigames.recorded).toHaveLength(1);
  });
});
