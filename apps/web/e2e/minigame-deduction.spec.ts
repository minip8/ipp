/**
 * Hidden figure, played in the browser: every guess is the solver's (a figure consistent with
 * all the feedback so far), computed here from the game's own logic and the seed, and entered
 * from the keyboard or by tapping the options.
 */
import {
  DEDUCTION_ATTRIBUTES,
  DEDUCTION_MODE_ROUNDS,
  type DeductionRound,
  deduction,
  deductionFeedback,
} from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  ATTRIBUTE_INFO,
  hiddenAt,
  roundLine,
  scoredGuesses,
  solverGuess,
} from '../src/features/minigames/deduction/logic';
import { setup } from './helpers';
import { begin, finished, resultScore } from './minigame-helpers';

const SEED = 4242;

/** Moves the on-screen choice from `from` to `to`: by keys, or by taps. */
type Enter = (page: Page, from: number[], to: number[], cursor: { at: number }) => Promise<void>;

const byKeys: Enter = async (page, from, to, cursor) => {
  for (let k = 0; k < to.length; k++) {
    const steps = ((to[k] ?? 0) - (from[k] ?? 0) + 4) % 4;
    if (steps === 0) continue;
    while (cursor.at < k) {
      await page.keyboard.press('ArrowDown');
      cursor.at++;
    }
    while (cursor.at > k) {
      await page.keyboard.press('ArrowUp');
      cursor.at--;
    }
    // Left for three steps right: the values wrap.
    if (steps === 3) await page.keyboard.press('ArrowLeft');
    else for (let i = 0; i < steps; i++) await page.keyboard.press('ArrowRight');
  }
};

const byTaps: Enter = async (page, from, to, cursor) => {
  for (let k = 0; k < to.length; k++) {
    if (to[k] === from[k]) continue;
    const info = ATTRIBUTE_INFO[DEDUCTION_ATTRIBUTES[k] ?? 'shape'];
    await page.getByRole('button', { name: `${info.label}: ${info.values[to[k] ?? 0]}` }).tap();
    cursor.at = k;
  }
};

/**
 * Play rounds with the solver. `stopAt` stops the run after the first guess of that round.
 * Returns the rounds the run reports.
 */
async function playRun(
  page: Page,
  mode: string,
  enter: Enter,
  opts: { stopAt?: number; touch?: boolean } = {},
) {
  const plan = DEDUCTION_MODE_ROUNDS[mode] ?? [];
  const rounds: DeductionRound[] = [];
  let points = 0;
  const go = page.getByTestId('ded-go');
  const press = () => (opts.touch ? go.tap() : page.keyboard.press('Enter'));
  for (const [r, n] of plan.entries()) {
    await expect(page.getByTestId('mg-status')).toHaveText(
      `Round ${r + 1} of ${plan.length} · ${n} attributes`,
    );
    await expect(page.getByTestId('mg-score')).toHaveText(String(points));
    await expect(page.getByTestId('ded-rows').locator('fieldset')).toHaveCount(n);
    const hidden = hiddenAt(SEED, r, n);
    const guesses: number[][] = [];
    let choice = Array.from({ length: n }, () => 0);
    const cursor = { at: 0 };
    for (;;) {
      const g = solverGuess(n, scoredGuesses(guesses, hidden));
      await enter(page, choice, g, cursor);
      choice = g;
      await press();
      guesses.push(g);
      const fb = deductionFeedback(g, hidden);
      if (fb === n) break;
      await expect(page.getByTestId('ded-feedback')).toHaveText(`${fb} of ${n} right`);
      await expect(page.getByTestId('ded-history-item')).toHaveCount(guesses.length);
      if (guesses.length === 1) {
        // The choices stay: guessing them again would only repeat the feedback.
        await expect(page.getByTestId('ded-note')).toContainText('You guessed this figure already');
        if (opts.touch) {
          await expect(go).toBeInViewport();
          await expect(page.getByTestId('ded-feedback')).toBeInViewport();
        }
      }
      if (opts.stopAt === r) {
        rounds.push({ attributes: n, hidden, guesses });
        await page.getByTestId('mg-stop').click();
        return rounds;
      }
    }
    const round = { attributes: n, hidden, guesses };
    rounds.push(round);
    await expect(page.getByTestId('ded-feedback')).toHaveText(roundLine(round));
    points = deduction.score({ rounds }, mode);
    await expect(page.getByTestId('mg-score')).toHaveText(String(points));
    await expect(go).toHaveText(r === plan.length - 1 ? /See results/ : /Next round/);
    await press();
  }
  return rounds;
}

for (const mode of Object.keys(DEDUCTION_MODE_ROUNDS)) {
  test(`${mode}: a whole run with a consistent guess every time`, async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'deduction', SEED, mode);
    const rounds = await playRun(page, mode, byKeys);
    const score = deduction.score({ rounds }, mode);
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(score));
    await expect(page.getByTestId('mg-new-best')).toBeVisible();
    await expect(page.getByTestId('ded-review-round')).toHaveCount(rounds.length);
    await expect(page.getByTestId('ded-review-guess')).toHaveCount(
      rounds.reduce((s, r) => s + r.guesses.length, 0),
    );
    // A consistent guess is never one the feedback had ruled out.
    await expect(page.getByTestId('ded-ruled-out')).toHaveCount(0);
    expect(backend.minigames.recorded).toHaveLength(1);
    expect(backend.minigames.recorded[0]).toMatchObject({ game: 'deduction', mode });
    expect(backend.minigames.recorded[0]?.result).toEqual({ rounds });
    expect(backend.minigames.runs[0]?.score).toBe(score);
  });
}

test('stopped mid-round, the unfinished round is kept and scores nothing', async ({ page }) => {
  await page.clock.install();
  const backend = await setup(page, (b) => b.minigames.clear());
  await begin(page, 'deduction', SEED + 1, 'deep');
  // A deliberately poor guess first: the same figure twice, the second already ruled out
  // unless the first was right.
  await page.keyboard.press('Enter');
  const hidden = hiddenAt(SEED + 1, 0, 3);
  const fb = deductionFeedback([0, 0, 0], hidden);
  if (fb === 3) return;
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('ded-history-item')).toHaveCount(2);
  await page.getByTestId('mg-stop').click();
  await finished(page);
  await expect(resultScore(page)).toHaveText('0');
  await expect(page.getByTestId('ded-ruled-out')).toHaveCount(1);
  expect(backend.minigames.recorded[0]?.result).toEqual({
    rounds: [
      {
        attributes: 3,
        hidden,
        guesses: [
          [0, 0, 0],
          [0, 0, 0],
        ],
      },
    ],
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('deep, by taps alone, with six attributes in view', async ({ page }) => {
    await page.clock.install();
    const backend = await setup(page, (b) => b.minigames.clear());
    await begin(page, 'deduction', SEED, 'deep');
    const rounds = await playRun(page, 'deep', byTaps, { touch: true, stopAt: 4 });
    const score = deduction.score({ rounds }, 'deep');
    await finished(page);
    await expect(resultScore(page)).toHaveText(String(score));
    expect(backend.minigames.recorded[0]?.result).toEqual({ rounds });
    expect(backend.minigames.runs[0]?.score).toBe(score);
  });
});
