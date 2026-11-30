/**
 * Best bet, played in the browser: each round's wagers and its best choice are computed here
 * from the seed with the game's own dealer, then chosen from the keyboard (or by tapping on a
 * phone): mostly the best, some a worse wager or a losing one, a pass and a timeout. The score
 * expected is the contract's, from the same choices.
 */
import { bestBetRoundMs, bestBetRoundPoints, bestBetScore } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  bestOf,
  type DealtRound,
  dealRun,
  recordOf,
  wagerLabel,
} from '../src/features/minigames/best-bet/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;
type Plan = 'best' | 'short' | 'lose' | 'pass' | 'wait';
const PLAN: Plan[] = [
  'best',
  'short',
  'best',
  'pass',
  'best',
  'lose',
  'wait',
  'best',
  'best',
  'short',
  'best',
  'lose',
];

/** What to choose: the plan's wager when the round has one (else the best), or a pass or nothing. */
function choiceFor(round: DealtRound, plan: Plan): number | 'pass' | null {
  const best = bestOf(round);
  if (plan === 'wait') return null;
  if (plan === 'pass') return 'pass';
  if (plan === 'best') return best;
  const i = round.findIndex((_, k) => {
    if (k === best) return false;
    const points = bestBetRoundPoints(recordOf(round, k, 0));
    return plan === 'lose' ? points < 0 : points > 0;
  });
  return i >= 0 ? i : best;
}

function expected(mode: string) {
  const deal = dealRun(SEED, mode);
  const choices = deal.map((round, i) => choiceFor(round, PLAN[i] ?? 'best'));
  const score = bestBetScore(deal.map((round, i) => recordOf(round, choices[i] ?? 'timed-out', 0)));
  return { deal, choices, score };
}

async function expectRound(page: Page, round: DealtRound, i: number) {
  await expect(page.getByTestId('mg-status')).toHaveText(`Round ${i + 1} of 12`);
  await expect(page.getByTestId('bb-wagers').locator(':scope > button')).toHaveCount(round.length);
  for (const [k, w] of round.entries())
    await expect(page.getByTestId(`bb-wager-${wagerLabel(k)}`)).toContainText(w.text);
}

async function expectMark(page: Page, round: DealtRound, choice: number | 'pass' | null) {
  const outcome = choice === null ? 'skipped' : choice === bestOf(round) ? 'right' : 'wrong';
  await expect(page.getByTestId('bb-feedback').getByTestId('mg-mark')).toHaveAttribute(
    'data-outcome',
    outcome,
  );
  // Every card shows its EV while the mark is up.
  await expect(page.getByTestId('bb-ev-1')).toHaveText(/^[+−]\$\d+\.\d\d$/);
}

test('standard: a run chosen from the keyboard, with worse and losing wagers, a pass and a timeout', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'best-bet', SEED, 'standard');
  const { deal, choices, score } = expected('standard');
  for (const [i, round] of deal.entries()) {
    await expectRound(page, round, i);
    const choice = choices[i] ?? null;
    if (choice === null) {
      // A key that is no wager of a three-wager round does nothing.
      await page.keyboard.press('4');
      await page.clock.runFor(bestBetRoundMs('standard') + 100);
      await expect(page.getByTestId('bb-feedback')).toContainText('Time up');
    } else if (choice === 'pass') await page.keyboard.press(i % 2 ? 'p' : '0');
    else await page.keyboard.press(wagerLabel(choice));
    await expectMark(page, round, choice);
    await page.clock.runFor(2600);
  }
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(score));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Score');
  const missed = choices.filter((c, i) => c !== bestOf(deal[i] as DealtRound)).length;
  await expect(page.getByTestId('bb-missed').locator(':scope > li')).toHaveCount(missed);
  await expect(page.getByTestId('bb-missed')).toContainText(' × $');
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'best-bet', mode: 'standard' });
  expect(backend.minigames.runs[0]?.score).toBe(score);
});

test('Stop part-way records the rounds chosen', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'best-bet', SEED + 1, 'four-wagers');
  const round = dealRun(SEED + 1, 'four-wagers')[0] as DealtRound;
  const best = bestOf(round);
  if (best === 'pass') await page.getByTestId('bb-pass').click();
  else await page.getByTestId(`bb-wager-${wagerLabel(best)}`).click();
  await expectMark(page, round, best);
  await page.clock.runFor(2600);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('100');
  expect(backend.minigames.recorded[0]).toMatchObject({ game: 'best-bet', mode: 'four-wagers' });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('four wagers: a run chosen by tapping', async ({ page }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'best-bet', SEED, 'four-wagers');
    const { deal, choices, score } = expected('four-wagers');
    for (const [i, round] of deal.entries()) {
      await expectRound(page, round, i);
      const choice = choices[i] ?? null;
      if (choice === null) await page.clock.runFor(bestBetRoundMs('four-wagers') + 100);
      else if (choice === 'pass') await page.getByTestId('bb-pass').tap();
      else await page.getByTestId(`bb-wager-${wagerLabel(choice)}`).tap();
      await expectMark(page, round, choice);
      await page.clock.runFor(2600);
    }
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(score));
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.runs[0]?.score).toBe(score);
  });
});
