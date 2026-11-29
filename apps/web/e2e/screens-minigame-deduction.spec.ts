/**
 * Visual review screenshots for hidden figure: the setup, a round being played (the first
 * guesses, a deep round of six attributes), the summary between rounds, and the results. Run
 * with SCREENS=1 playwright test screens-minigame-deduction.
 */
import { DEDUCTION_ATTRIBUTES, deductionFeedback } from '@ipp/contracts';
import { expect, type Page, test } from '@playwright/test';
import {
  ATTRIBUTE_INFO,
  hiddenAt,
  scoredGuesses,
  solverGuess,
} from '../src/features/minigames/deduction/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 4242;
/** Guess `g` by clicking its options, from `from`. */
async function guess(page: Page, from: number[], g: number[]) {
  for (const [k, v] of g.entries()) {
    const info = ATTRIBUTE_INFO[DEDUCTION_ATTRIBUTES[k] ?? 'shape'];
    if (from[k] !== v)
      await page.getByRole('button', { name: `${info.label}: ${info.values[v]}` }).click();
  }
  await page.getByTestId('ded-go').click();
}

interface Round {
  hidden: number[];
  guesses: number[][];
  choice: number[];
}
const round = (r: number, n: number): Round => ({
  hidden: hiddenAt(SEED, r, n),
  guesses: [],
  choice: Array.from({ length: n }, () => 0),
});

/** Play on with the solver, up to `upTo` guesses in the round; true when it was solved. */
async function playOn(page: Page, st: Round, upTo = 12) {
  const n = st.hidden.length;
  while (st.guesses.length < upTo) {
    const g = solverGuess(n, scoredGuesses(st.guesses, st.hidden));
    await guess(page, st.choice, g);
    st.choice = g;
    st.guesses.push(g);
    if (deductionFeedback(g, st.hidden) === n) return true;
  }
  return false;
}

for (const width of WIDTHS) {
  test.describe(`hidden figure at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, play, between rounds and results', async ({ page }) => {
      await page.clock.install();
      await setup(page);
      await rememberMode(page, 'deduction', 'deep');
      await page.goto(gamePath('deduction', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-deduction-setup', { fullPage: true });
      await expect(page.getByRole('button', { name: 'Start' })).toBeEnabled();
      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await page.clock.runFor(3000);
      await shoot(page, 'mg-deduction-start');
      const first = round(0, 3);
      await playOn(page, first, 2);
      // The choices stay after a guess: the note says this figure was guessed already.
      await shoot(page, 'mg-deduction-guesses');
      await playOn(page, first);
      await shoot(page, 'mg-deduction-between');
      for (const [r, n] of [
        [1, 4],
        [2, 5],
        [3, 5],
      ] as const) {
        await page.getByTestId('ded-go').click();
        await playOn(page, round(r, n));
      }
      await page.getByTestId('ded-go').click();
      await playOn(page, round(4, 6), 4);
      await shoot(page, 'mg-deduction-six', { fullPage: true });
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-deduction-results', { fullPage: true });
    });
  });
}
