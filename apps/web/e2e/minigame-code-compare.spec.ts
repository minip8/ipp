/**
 * Code compare, played in the browser: each round's reference and candidates are computed here
 * from the seed with the game's own generator, picked right or wrong from the keyboard or by a
 * tap, or let pass until the window closes.
 */
import { CODE_COMPARE_ROUNDS, codeCompareWindowMs } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import { roundAt } from '../src/features/minigames/code-compare/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

type Move = 'right' | 'wrong' | 'timeout';
type Recorded = { rounds: { outcome: Move; ms: number; kind?: string }[] };
const roundsOf = (recorded: { result: unknown } | undefined) =>
  (recorded?.result as Recorded | undefined)?.rounds ?? [];

/** The `index`-th round is up and shows what the generator made. Returns that round. */
async function expectRound(page: Page, seed: number, index: number) {
  const r = roundAt(seed, index);
  await expect(page.getByTestId('mg-status')).toHaveText(
    `Round ${index + 1} of ${CODE_COMPARE_ROUNDS}`,
  );
  await expect(page.getByTestId('cc-reference')).toHaveText(r.reference);
  for (const [k, c] of r.candidates.entries())
    await expect(page.getByTestId(`cc-code-${k}`)).toHaveText(c);
  return r;
}

/** Play one round with the keyboard (or a tap), then wait out the blank to the next. */
async function playRound(
  page: Page,
  seed: number,
  mode: string,
  index: number,
  move: Move,
  how: 'key' | 'tap' = 'key',
) {
  const r = await expectRound(page, seed, index);
  // After the last round the run is over and the results replace the mark.
  const last = index === CODE_COMPARE_ROUNDS - 1;
  await page.clock.runFor(400);
  if (move === 'timeout') {
    await page.clock.runFor(codeCompareWindowMs(mode, index) - 400 + 60);
    if (!last) {
      await expect(page.getByTestId('mg-mark')).toHaveAttribute('data-outcome', 'skipped');
      await expect(page.getByTestId('mg-mark')).toHaveText('Too slow');
    }
  } else {
    const choice = move === 'right' ? r.answer : (r.answer + 1) % 4;
    if (how === 'tap') await page.getByTestId(`cc-choice-${choice}`).tap();
    else await page.keyboard.press(String(choice + 1));
    if (!last) await expect(page.getByTestId('mg-mark')).toHaveAttribute('data-outcome', move);
  }
  if (!last) {
    // The blank: the codes are gone and keys do nothing.
    await expect(page.getByTestId('cc-reference')).toBeHidden();
    await page.keyboard.press(String(r.answer + 1));
    await page.clock.runFor(360);
  }
}

test('standard: a whole run of right, wrong and timed-out rounds, keys in the blank ignored', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'code-compare', SEED, 'standard');
  const plan: Move[] = Array.from({ length: CODE_COMPARE_ROUNDS }, (_, i) =>
    i === 4 || i === 17 ? 'timeout' : i % 7 === 3 ? 'wrong' : 'right',
  );
  let score = 0;
  for (const [i, move] of plan.entries()) {
    await playRound(page, SEED, 'standard', i, move);
    score += move === 'right' ? 1 : move === 'wrong' ? -1 : 0;
    if (i < CODE_COMPARE_ROUNDS - 1)
      await expect(page.getByTestId('mg-score')).toHaveText(String(score));
  }
  const right = plan.filter((m) => m === 'right').length;
  const wrong = plan.filter((m) => m === 'wrong').length;
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(right - wrong));
  await expect(page.getByTestId('mg-review-stats')).toContainText(`Right${right}`);
  await expect(page.getByTestId('mg-review-stats')).toContainText(`Wrong${wrong}`);
  await expect(page.getByTestId('mg-review-stats')).toContainText('Too slow2');
  await expect(page.getByTestId('cc-kinds').getByRole('listitem')).toHaveCount(4);
  await expect(page.getByTestId('cc-halves')).toBeVisible();
  expect(backend.minigames.recorded).toHaveLength(1);
  const recorded = backend.minigames.recorded[0];
  expect(recorded).toMatchObject({ game: 'code-compare', mode: 'standard' });
  const rounds = roundsOf(recorded);
  expect(rounds.map((r) => r.outcome)).toEqual(plan);
  for (const [i, r] of rounds.entries()) {
    if (r.outcome !== 'wrong') continue;
    const g = roundAt(SEED, i);
    expect(r.kind).toBe(g.kinds[(g.answer + 1) % 4]);
  }
  expect(backend.minigames.runs[0]?.score).toBe(right - wrong);
});

test('pressure: shorter windows, then Stop part-way', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'code-compare', SEED, 'pressure');
  const plan: Move[] = ['right', 'right', 'timeout', 'wrong', 'right', 'right'];
  for (const [i, move] of plan.entries()) await playRound(page, SEED, 'pressure', i, move);
  await expectRound(page, SEED, plan.length);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('3');
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'code-compare', mode: 'pressure' });
  const rounds = roundsOf(backend.minigames.recorded[0]);
  expect(rounds).toHaveLength(plan.length);
  expect(rounds[2]?.ms).toBe(codeCompareWindowMs('pressure', 2));
  expect(backend.minigames.runs[0]?.score).toBe(3);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the candidates are tapped', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'code-compare', SEED + 1);
    const plan: Move[] = ['right', 'wrong', 'right', 'right'];
    for (const [i, move] of plan.entries()) {
      const box = await page.getByTestId('cc-choice-0').boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      await playRound(page, SEED + 1, 'standard', i, move, 'tap');
    }
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText('2');
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.runs[0]?.score).toBe(2);
  });
});
