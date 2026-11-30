/**
 * Fair stake, played in the browser: stakes typed into the field (with and without a dollar
 * sign), a refusal, skips by key and by button, the clock running out and Stop. Every bet and
 * its fair stake is computed here from the seed with the game's own generator.
 */
import { expect, type Page, test } from '@playwright/test';
import { buildBets, type StakeBet } from '../src/features/minigames/fair-stake/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

async function expectBet(page: Page, b: StakeBet, n: number, total: number) {
  await expect(page.getByTestId('mg-status')).toHaveText(`Bet ${n} of ${total}`);
  await expect(page.getByTestId('stake-setup')).toHaveText(b.event.setup);
  await expect(page.getByTestId('stake-event')).toHaveText(b.event.text);
  await expect(page.getByTestId('stake-payout')).toHaveText(`$${b.payout}`);
}

/** A cent off the fair stake. */
const wrongStake = (b: StakeBet) => ((b.cents + 1) / 100).toFixed(2);

test('30 in 12 minutes: typed stakes, a refusal, skips, then the clock runs out', async ({
  page,
}) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'fair-stake', SEED, 'standard');
  const bets = buildBets('standard', SEED);
  const field = page.getByTestId('stake-answer');
  await expect(field).toBeFocused();

  // A percentage is not a stake: refused, the text kept, nothing counted.
  await expectBet(page, bets[0] as StakeBet, 1, 30);
  await page.keyboard.type('20%');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('stake-mark')).toContainText('An amount, not a percentage');
  await expect(field).toHaveValue('20%');
  await expect(page.getByTestId('mg-status')).toHaveText('Bet 1 of 30');
  await field.fill('');

  // r = right, $ = right with a dollar sign, w = wrong, s = skip (Shift+Enter, then the button).
  const plan = 'r$wsrrwrs';
  let score = 0;
  for (const [i, what] of [...plan].entries()) {
    const b = bets[i] as StakeBet;
    await expectBet(page, b, i + 1, 30);
    if (what === 's') {
      if (i < 5) await page.keyboard.press('Shift+Enter');
      else await page.getByTestId('stake-skip').click();
    } else {
      await page.keyboard.type(
        what === 'w' ? wrongStake(b) : what === '$' ? `$${b.stake}` : b.stake,
      );
      await page.keyboard.press('Enter');
    }
    score += what === 'w' ? -1 : what === 's' ? 0 : 1;
    await expect(page.getByTestId('mg-score')).toHaveText(String(score));
    await expect(field).toHaveValue('');
    await expect(field).toBeFocused();
    const mark = page.getByTestId('stake-mark').getByTestId('mg-mark');
    await expect(mark).toHaveAttribute(
      'data-outcome',
      what === 'w' ? 'wrong' : what === 's' ? 'skipped' : 'right',
    );
    if (what === 'w' || what === 's')
      await expect(mark).toContainText(
        `fair stake $${b.stake} at p = ${b.event.num}/${b.event.den}`,
      );
    await page.clock.runFor(5000);
  }
  await expectBet(page, bets[plan.length] as StakeBet, plan.length + 1, 30);
  await page.clock.runFor(12 * 60_000);
  await finished(page);
  await expect(resultScore(page)).toHaveText(String(score));
  await expect(page.getByTestId('mg-review-stats')).toContainText('Right5');
  const missed = page.getByTestId('stake-missed').getByRole('listitem');
  await expect(missed).toHaveCount(4);
  const w = bets[2] as StakeBet;
  await expect(missed.first()).toContainText(`${w.event.line}, win $${w.payout}`);
  await expect(missed.first()).toContainText(`you gave ${wrongStake(w)}`);
  await expect(missed.first()).toContainText(`p = ${w.event.num}/${w.event.den}, p/(1 − p) = `);
  await expect(page.getByTestId('stake-advice')).toContainText('The clock ran out with 21 of 30');
  expect(backend.minigames.recorded).toHaveLength(1);
  expect(backend.minigames.recorded[0]).toMatchObject({
    game: 'fair-stake',
    mode: 'standard',
    result: { endedBy: 'time', playedMs: 720_000 },
  });
  expect(backend.minigames.runs[0]?.score).toBe(score);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('10 in 4 minutes: stakes typed, a tap to skip, then Stop', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'fair-stake', SEED, 'short');
    const bets = buildBets('short', SEED);
    const field = page.getByTestId('stake-answer');
    await expect(field).toBeFocused();
    const plan = 'rwrsr';
    let score = 0;
    for (const [i, what] of [...plan].entries()) {
      const b = bets[i] as StakeBet;
      await expectBet(page, b, i + 1, 10);
      if (what === 's') await page.getByTestId('stake-skip').tap();
      else {
        await page.keyboard.type(what === 'r' ? b.stake : wrongStake(b));
        await page.keyboard.press('Enter');
      }
      score += what === 'r' ? 1 : what === 'w' ? -1 : 0;
      await expect(page.getByTestId('mg-score')).toHaveText(String(score));
      // A tap elsewhere never takes the focus from the field.
      await expect(field).toBeFocused();
      await page.clock.runFor(3000);
    }
    await page.getByTestId('mg-stop').tap();
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(score));
    await expect(page.getByTestId('stake-missed').getByRole('listitem')).toHaveCount(2);
    await expect(page.getByTestId('mg-save')).toContainText('Saved');
    expect(backend.minigames.recorded[0]).toMatchObject({
      mode: 'short',
      result: { endedBy: 'stop', playedMs: plan.length * 3000 },
    });
    expect(backend.minigames.runs[0]?.score).toBe(score);
  });
});
